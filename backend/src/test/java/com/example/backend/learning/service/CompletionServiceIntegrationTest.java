package com.example.backend.learning.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.backend.identity.CurrentUser;
import com.example.backend.learning.dto.SessionDtos.CompleteResponse;
import com.example.backend.learning.dto.SessionDtos.SessionPayload;
import com.example.backend.shared.exception.ApiException;
import com.example.backend.shared.exception.ErrorCode;
import java.sql.Date;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** Chốt bài: XP chỉ cộng một lần, streak và "hôm nay" theo múi giờ người học. */
class CompletionServiceIntegrationTest extends LearningIntegrationTest {

	private static final int THREADS = 8;

	@Test
	@DisplayName("Nhiều request /complete đồng thời cho cùng một phiên -> XP chỉ cộng MỘT lần")
	void concurrentCompleteAwardsXpOnce() throws Exception {
		CurrentUser user = newUser();
		SessionPayload payload = start(user, LESSON_1);
		answerAll(user, payload);
		long sessionId = payload.session().id();

		// Mọi luồng chờ ở vạch xuất phát rồi cùng bấm "hoàn thành" một lúc
		CountDownLatch go = new CountDownLatch(1);
		Callable<Object> task = () -> {
			go.await();
			try {
				return completion.complete(user, sessionId);
			} catch (ApiException e) {
				return e;
			}
		};

		ExecutorService pool = Executors.newFixedThreadPool(THREADS);
		List<Object> results = new ArrayList<>();
		try {
			List<Future<Object>> futures = new ArrayList<>();
			for (int i = 0; i < THREADS; i++) {
				futures.add(pool.submit(task));
			}
			go.countDown();
			for (Future<Object> future : futures) {
				results.add(future.get(60, TimeUnit.SECONDS));
			}
		} finally {
			pool.shutdownNow();
		}

		List<CompleteResponse> succeeded = results.stream()
				.filter(CompleteResponse.class::isInstance).map(CompleteResponse.class::cast).toList();
		List<ApiException> rejected = results.stream()
				.filter(ApiException.class::isInstance).map(ApiException.class::cast).toList();

		assertThat(succeeded).as("dung mot request thanh cong").hasSize(1);
		assertThat(rejected).hasSize(THREADS - 1)
				.allSatisfy(e -> assertThat(e.getCode()).isEqualTo(ErrorCode.SESSION_NOT_ACTIVE));

		// Bài 1 hoàn hảo: 10 XP + 5 thưởng — và chỉ một lần, ở mọi bảng bị chạm
		assertThat(succeeded.getFirst().xpEarned()).isEqualTo(15);
		assertThat(statInt(user, "total_xp")).isEqualTo(15);
		assertThat(statInt(user, "total_lessons")).isEqualTo(1);
		assertThat(jdbc.queryForObject(
				"SELECT times_completed FROM user_lesson_progress WHERE user_id = ? AND lesson_id = ?",
				Integer.class, user.id(), LESSON_1)).isEqualTo(1);
		assertThat(jdbc.queryForObject(
				"SELECT xp_in_course FROM user_courses WHERE user_id = ? AND course_id = ?",
				Integer.class, user.id(), COURSE)).isEqualTo(15);
	}

	@Test
	@DisplayName("Chưa trả lời đúng đủ số câu thì không chốt được bài")
	void completeRequiresAllExercisesCorrect() {
		CurrentUser user = newUser();
		SessionPayload payload = start(user, LESSON_1);
		long sessionId = payload.session().id();

		assertApiError(ErrorCode.SESSION_INCOMPLETE, () -> completion.complete(user, sessionId));

		// Trả lời đúng MỘT câu năm lần vẫn chỉ tính là một câu (COUNT DISTINCT)
		long first = exerciseIds(payload).getFirst();
		for (int i = 0; i < payload.session().totalExercises(); i++) {
			answerCorrect(user, sessionId, first);
		}
		assertApiError(ErrorCode.SESSION_INCOMPLETE, () -> completion.complete(user, sessionId));
		assertThat(statInt(user, "total_xp")).isZero();
	}

	@Test
	@DisplayName("Streak: ngày đầu = 1, hôm sau +1, bỏ một ngày thì về 1; kỷ lục không tụt")
	void streakFollowsCalendarDays() {
		CurrentUser user = newUser();

		CompleteResponse day1 = finishLesson(user, LESSON_1);
		assertThat(day1.streak()).isEqualTo(1);
		assertThat(day1.streakIncreased()).isTrue();

		// Cùng ngày học thêm: streak giữ nguyên
		CompleteResponse sameDay = finishLesson(user, LESSON_1);
		assertThat(sameDay.streak()).isEqualTo(1);
		assertThat(sameDay.streakIncreased()).isFalse();

		clock.advance(Duration.ofDays(1));
		CompleteResponse day2 = finishLesson(user, LESSON_2);
		assertThat(day2.streak()).isEqualTo(2);
		assertThat(day2.streakIncreased()).isTrue();

		// Bỏ trống một ngày -> đứt chuỗi
		clock.advance(Duration.ofDays(2));
		CompleteResponse day4 = finishLesson(user, LESSON_1);
		assertThat(day4.streak()).isEqualTo(1);
		assertThat(statInt(user, "longest_streak")).isEqualTo(2);
	}

	@Test
	@DisplayName("\"Hôm nay\" tính theo múi giờ người học: 23:30 và 00:30 giờ VN là hai ngày, dù cùng ngày UTC")
	void dayBoundaryUsesUserTimezone() {
		Instant lateEvening = Instant.parse("2026-09-10T16:30:00Z"); // 23:30 ngày 10 giờ VN
		Instant pastMidnight = Instant.parse("2026-09-10T17:30:00Z"); // 00:30 ngày 11 giờ VN

		CurrentUser hanoi = newUser("Asia/Ho_Chi_Minh");
		CurrentUser london = newUser("UTC");

		clock.set(lateEvening);
		finishLesson(hanoi, LESSON_1);
		finishLesson(london, LESSON_1);

		clock.set(pastMidnight);
		CompleteResponse hanoiNext = finishLesson(hanoi, LESSON_2);
		CompleteResponse londonNext = finishLesson(london, LESSON_2);

		assertThat(hanoiNext.streak()).as("VN da sang ngay moi").isEqualTo(2);
		assertThat(londonNext.streak()).as("UTC van cung ngay").isEqualTo(1);

		// today_xp của ngày mới bắt đầu lại từ bài vừa học (10 + 5), không cộng dồn hôm qua
		assertThat(statInt(hanoi, "today_xp")).isEqualTo(15);
		assertThat(stats(hanoi).get("last_activity_date")).isEqualTo(Date.valueOf(LocalDate.of(2026, 9, 11)));
		assertThat(statInt(london, "today_xp")).isEqualTo(30);
	}

	@Test
	@DisplayName("Cấp độ = FLOOR(SQRT(total_xp / 50)) + 1, không cộng XP hai lần")
	void levelUsesTotalXpOnce() {
		CurrentUser user = newUser();
		// Đặt sẵn 430 XP: bản stored procedure cũ tính cấp trên 430 + 15 + 15 = 460 -> cấp 4
		jdbc.update("UPDATE user_stats SET total_xp = 430, level = 3 WHERE user_id = ?", user.id());

		CompleteResponse result = finishLesson(user, LESSON_1);

		assertThat(result.totalXp()).isEqualTo(445);
		assertThat(result.level()).isEqualTo(3); // FLOOR(SQRT(445 / 50)) + 1 = 3
		assertThat(result.levelUp()).isFalse();
	}
}
