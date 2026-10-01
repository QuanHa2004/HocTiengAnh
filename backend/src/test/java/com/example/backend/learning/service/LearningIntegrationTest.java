package com.example.backend.learning.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.example.backend.identity.CurrentUser;
import com.example.backend.identity.UserRole;
import com.example.backend.identity.dto.RegisterRequest;
import com.example.backend.identity.service.AuthService;
import com.example.backend.identity.service.ClientInfo;
import com.example.backend.learning.dto.ClientExercise;
import com.example.backend.learning.dto.SessionDtos.Answer;
import com.example.backend.learning.dto.SessionDtos.AnswerRequest;
import com.example.backend.learning.dto.SessionDtos.AnswerResponse;
import com.example.backend.learning.dto.SessionDtos.CompleteResponse;
import com.example.backend.learning.dto.SessionDtos.SessionPayload;
import com.example.backend.shared.exception.ApiException;
import com.example.backend.shared.exception.ErrorCode;
import com.example.backend.support.MutableClock;
import com.example.backend.support.MySqlTestConfig;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * Nền chung cho integration test của module learning: MySQL thật, đồng hồ chỉnh
 * được, và các hàm tiện ích để đi hết một bài học.
 *
 * Test gọi thẳng service (không qua HTTP) — thứ cần kiểm ở đây là transaction,
 * khoá hàng và phép tính XP/streak/tim; lớp controller đã có smoke test lo.
 *
 * Cố ý KHÔNG đánh dấu @Transactional: test cần transaction thật commit như lúc
 * chạy, nhất là test đồng thời. Mỗi test tự tạo người dùng mới nên không dẫm chân
 * nhau.
 */
@SpringBootTest
@Import(MySqlTestConfig.class)
abstract class LearningIntegrationTest {

	/** Khoá "Tiếng Anh cơ bản" trong db/migration/V9__seed_demo_course.sql. */
	static final int COURSE = 1;
	/** Bài 1 — 5 câu, 10 XP. */
	static final int LESSON_1 = 1;
	/** Bài 2 — 3 câu, 10 XP, chỉ mở sau bài 1. */
	static final int LESSON_2 = 2;

	private static final AtomicInteger USER_SEQ = new AtomicInteger();

	@Autowired
	AuthService auth;
	@Autowired
	SessionService sessions;
	@Autowired
	AnswerService answers;
	@Autowired
	CompletionService completion;
	@Autowired
	HeartService hearts;
	@Autowired
	JdbcTemplate jdbc;
	@Autowired
	MutableClock clock;

	@BeforeEach
	void resetClock() {
		clock.set(MySqlTestConfig.DEFAULT_NOW);
	}

	/* --- Người dùng ------------------------------------------------------- */

	CurrentUser newUser() {
		return newUser("Asia/Ho_Chi_Minh");
	}

	CurrentUser newUser(String timezone) {
		String username = "it_" + System.nanoTime() % 1_000_000_000L + "_" + USER_SEQ.incrementAndGet();
		auth.register(new RegisterRequest(username + "@example.com", "password123", username, null, timezone, COURSE),
				new ClientInfo("127.0.0.1", "integration-test"));
		Map<String, Object> row = jdbc.queryForMap("SELECT id, public_id FROM users WHERE username = ?", username);
		return new CurrentUser(((Number) row.get("id")).longValue(), (String) row.get("public_id"),
				username + "@example.com", username, username, null, timezone, "vi", UserRole.LEARNER, COURSE);
	}

	Map<String, Object> stats(CurrentUser user) {
		return jdbc.queryForMap("SELECT * FROM user_stats WHERE user_id = ?", user.id());
	}

	int statInt(CurrentUser user, String column) {
		return ((Number) stats(user).get(column)).intValue();
	}

	/* --- Phiên học -------------------------------------------------------- */

	SessionPayload start(CurrentUser user, int lessonId) {
		return sessions.startLesson(user, lessonId, UUID.randomUUID()).payload();
	}

	static List<Long> exerciseIds(SessionPayload payload) {
		return payload.exercises().stream().map(ClientExercise::id).toList();
	}

	AnswerResponse answerCorrect(CurrentUser user, long sessionId, long exerciseId) {
		return answers.answer(user, sessionId, new AnswerRequest(exerciseId, correctAnswer(exerciseId), 1000));
	}

	AnswerResponse answerWrong(CurrentUser user, long sessionId, long exerciseId) {
		return answers.answer(user, sessionId, new AnswerRequest(exerciseId, wrongAnswer(exerciseId), 1000));
	}

	/** Trả lời đúng mọi câu của phiên, chưa chốt bài. */
	void answerAll(CurrentUser user, SessionPayload payload) {
		for (long exerciseId : exerciseIds(payload)) {
			assertThat(answerCorrect(user, payload.session().id(), exerciseId).correct()).isTrue();
		}
	}

	/** Mở bài, trả lời đúng hết, chốt bài. */
	CompleteResponse finishLesson(CurrentUser user, int lessonId) {
		SessionPayload payload = start(user, lessonId);
		answerAll(user, payload);
		return completion.complete(user, payload.session().id());
	}

	/* --- Đáp án tra thẳng từ database ------------------------------------ */
	// Cùng cách với scripts/smoke-api.mjs: test đóng vai server tự tra đáp án, điều
	// mà client không làm được vì payload không chứa đáp án.

	private record Option(long id, String role, String pairKey, boolean correct) {
	}

	private List<Option> options(long exerciseId) {
		return jdbc.query(
				"SELECT id, role, pair_key, is_correct FROM exercise_options WHERE exercise_id = ? ORDER BY position",
				(rs, i) -> new Option(rs.getLong("id"), rs.getString("role"), rs.getString("pair_key"),
						rs.getBoolean("is_correct")),
				exerciseId);
	}

	private String type(long exerciseId) {
		return jdbc.queryForObject("SELECT type FROM exercises WHERE id = ?", String.class, exerciseId);
	}

	Answer correctAnswer(long exerciseId) {
		List<Option> options = options(exerciseId);
		return switch (type(exerciseId)) {
			case "word_bank" -> new Answer(
					options.stream().filter(o -> "token".equals(o.role())).map(Option::id).toList(), null, null);
			case "matching_pairs" -> {
				List<Option> rights = options.stream().filter(o -> "pair_right".equals(o.role())).toList();
				List<List<Long>> pairs = new ArrayList<>();
				for (Option left : options.stream().filter(o -> "pair_left".equals(o.role())).toList()) {
					Option right = rights.stream().filter(r -> r.pairKey().equals(left.pairKey())).findFirst().orElseThrow();
					pairs.add(List.of(left.id(), right.id()));
				}
				yield new Answer(null, pairs, null);
			}
			default -> new Answer(List.of(options.stream().filter(Option::correct).findFirst().orElseThrow().id()),
					null, null);
		};
	}

	Answer wrongAnswer(long exerciseId) {
		List<Option> options = options(exerciseId);
		return switch (type(exerciseId)) {
			case "word_bank" -> {
				List<Long> tokens = new ArrayList<>(
						options.stream().filter(o -> "token".equals(o.role())).map(Option::id).toList());
				yield new Answer(tokens.reversed(), null, null);
			}
			case "matching_pairs" -> {
				List<Option> lefts = options.stream().filter(o -> "pair_left".equals(o.role())).toList();
				List<Option> rights = options.stream().filter(o -> "pair_right".equals(o.role())).toList();
				List<List<Long>> pairs = new ArrayList<>();
				for (int i = 0; i < lefts.size(); i++) {
					// Nối lệch một bước -> chắc chắn sai
					pairs.add(List.of(lefts.get(i).id(), rights.get((i + 1) % rights.size()).id()));
				}
				yield new Answer(null, pairs, null);
			}
			default -> new Answer(List.of(options.stream().filter(o -> !o.correct()).findFirst().orElseThrow().id()),
					null, null);
		};
	}

	/* --- Kiểm tra lỗi nghiệp vụ ------------------------------------------ */

	static void assertApiError(ErrorCode code, ThrowingCallable call) {
		assertThatThrownBy(call).isInstanceOfSatisfying(ApiException.class,
				e -> assertThat(e.getCode()).as(e.getMessage()).isEqualTo(code));
	}
}
