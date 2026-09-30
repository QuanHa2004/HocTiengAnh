package com.example.backend.learning.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.backend.identity.CurrentUser;
import com.example.backend.learning.dto.SessionDtos.AnswerRequest;
import com.example.backend.learning.dto.SessionDtos.SessionPayload;
import com.example.backend.shared.exception.ErrorCode;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** Các lớp chặn khi mở phiên và khi trả lời — không tin bất cứ thứ gì client gửi lên. */
class SessionGuardIntegrationTest extends LearningIntegrationTest {

	@Test
	@DisplayName("Không mở được bài chưa tới lượt, dù gọi thẳng service")
	void lockedLessonIsRejected() {
		CurrentUser user = newUser();

		assertApiError(ErrorCode.LESSON_LOCKED, () -> start(user, LESSON_2));

		finishLesson(user, LESSON_1);
		assertThat(start(user, LESSON_2).session().lessonId()).isEqualTo(LESSON_2);
	}

	@Test
	@DisplayName("Cùng idempotencyKey gửi lại -> nhận đúng phiên cũ, không tạo phiên thứ hai")
	void sameIdempotencyKeyResumesSession() {
		CurrentUser user = newUser();
		UUID key = UUID.randomUUID();

		SessionService.StartResult first = sessions.startLesson(user, LESSON_1, key);
		SessionService.StartResult again = sessions.startLesson(user, LESSON_1, key);

		assertThat(first.created()).isTrue();
		assertThat(again.created()).isFalse();
		assertThat(again.payload().resumed()).isTrue();
		assertThat(again.payload().session().id()).isEqualTo(first.payload().session().id());
		assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM lesson_sessions WHERE user_id = ?", Integer.class,
				user.id())).isEqualTo(1);
	}

	@Test
	@DisplayName("Không trả lời được câu nằm ngoài bài của phiên")
	void exerciseOutsideSessionIsRejected() {
		CurrentUser user = newUser();
		SessionPayload payload = start(user, LESSON_1);

		Long foreign = jdbc.queryForObject("""
				SELECT exercise_id FROM lesson_exercises
				 WHERE lesson_id = ?
				   AND exercise_id NOT IN (SELECT exercise_id FROM lesson_exercises WHERE lesson_id = ?)
				 LIMIT 1""", Long.class, LESSON_2, LESSON_1);

		assertApiError(ErrorCode.BAD_REQUEST, () -> answers.answer(user, payload.session().id(),
				new AnswerRequest(foreign, correctAnswer(foreign), 1000)));
		assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM session_answers WHERE session_id = ?", Integer.class,
				payload.session().id())).isZero();
	}

	@Test
	@DisplayName("Không chạm được phiên của người khác")
	void otherUsersSessionIsHidden() {
		CurrentUser owner = newUser();
		CurrentUser intruder = newUser();
		SessionPayload payload = start(owner, LESSON_1);
		long exerciseId = exerciseIds(payload).getFirst();

		assertApiError(ErrorCode.NOT_FOUND, () -> answerCorrect(intruder, payload.session().id(), exerciseId));
		assertApiError(ErrorCode.NOT_FOUND, () -> completion.complete(intruder, payload.session().id()));
	}
}
