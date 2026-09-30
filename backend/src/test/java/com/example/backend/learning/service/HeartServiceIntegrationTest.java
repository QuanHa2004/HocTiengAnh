package com.example.backend.learning.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.backend.identity.CurrentUser;
import com.example.backend.learning.dto.SessionDtos.AnswerResponse;
import com.example.backend.learning.dto.SessionDtos.CompleteResponse;
import com.example.backend.learning.dto.SessionDtos.SessionPayload;
import com.example.backend.learning.dto.SessionDtos.StartPracticeRequest;
import com.example.backend.learning.dto.StatsDtos.HeartsState;
import com.example.backend.learning.entity.LearningEnums.SessionState;
import com.example.backend.shared.exception.ErrorCode;
import java.time.Duration;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** Tim: mất khi sai, hồi lười theo thời gian, và lối thoát bằng bài luyện tập. */
class HeartServiceIntegrationTest extends LearningIntegrationTest {

	@Test
	@DisplayName("Hồi tim giữ phần dư thời gian: mất 2 tim, 45 phút sau còn đếm ngược 15 phút")
	void regenKeepsRemainder() {
		CurrentUser user = newUser();
		SessionPayload payload = start(user, LESSON_1);
		long exerciseId = exerciseIds(payload).getFirst();

		answerWrong(user, payload.session().id(), exerciseId);
		AnswerResponse second = answerWrong(user, payload.session().id(), exerciseId);
		assertThat(second.hearts().hearts()).isEqualTo(3);

		// 29 phút: chưa đủ một chu kỳ 30 phút
		clock.advance(Duration.ofMinutes(29));
		assertThat(hearts.currentState(user.id()).hearts()).isEqualTo(3);

		// 45 phút: hồi 1 tim, 15 phút dư được giữ lại cho tim kế tiếp
		clock.advance(Duration.ofMinutes(16));
		HeartsState afterRegen = hearts.currentState(user.id());
		assertThat(afterRegen.hearts()).isEqualTo(4);
		assertThat(afterRegen.secondsToNextHeart()).isEqualTo(15 * 60);

		// 60 phút: đầy tim, không còn đếm ngược
		clock.advance(Duration.ofMinutes(15));
		HeartsState full = hearts.currentState(user.id());
		assertThat(full.hearts()).isEqualTo(5);
		assertThat(full.secondsToNextHeart()).isNull();
	}

	@Test
	@DisplayName("Hết tim: phiên thất bại, không mở được bài mới; luyện tập không trừ tim và hồi +1 tim")
	void outOfHeartsThenPracticeRestoresOne() {
		CurrentUser user = newUser();
		finishLesson(user, LESSON_1); // cần một bài đã xong để có câu ôn tập

		// Sai 5 lần liên tiếp ở bài 2
		SessionPayload lesson = start(user, LESSON_2);
		long sessionId = lesson.session().id();
		long exerciseId = exerciseIds(lesson).getFirst();
		AnswerResponse last = null;
		for (int i = 0; i < 5; i++) {
			last = answerWrong(user, sessionId, exerciseId);
		}
		assertThat(last.hearts().hearts()).isZero();
		assertThat(last.sessionState()).isEqualTo(SessionState.FAILED);

		// Phiên hỏng: không trả lời tiếp, không chốt lấy XP được
		assertApiError(ErrorCode.SESSION_NOT_ACTIVE, () -> answerCorrect(user, sessionId, exerciseId));
		assertApiError(ErrorCode.SESSION_NOT_ACTIVE, () -> completion.complete(user, sessionId));
		// Hết tim thì không mở được bài mới
		assertApiError(ErrorCode.NO_HEARTS, () -> start(user, LESSON_2));

		int xpBefore = statInt(user, "total_xp");

		// Lối thoát: bài luyện tập vào được dù 0 tim
		SessionPayload practice = sessions.startPractice(user,
				new StartPracticeRequest(UUID.randomUUID(), COURSE, 3)).payload();
		long practiceId = practice.session().id();

		AnswerResponse wrong = answerWrong(user, practiceId, exerciseIds(practice).getFirst());
		assertThat(wrong.correct()).isFalse();
		assertThat(wrong.hearts().hearts()).as("luyen tap sai khong bi tru tim").isZero();
		assertThat(wrong.sessionState()).isEqualTo(SessionState.ACTIVE);

		answerAll(user, practice);
		CompleteResponse done = completion.complete(user, practiceId);

		assertThat(done.xpEarned()).isEqualTo(5);
		assertThat(done.hearts().hearts()).isEqualTo(1);
		assertThat(statInt(user, "total_xp")).isEqualTo(xpBefore + 5);
	}
}
