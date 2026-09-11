package com.example.backend.learning.service;

import com.example.backend.content.ContentApi;
import com.example.backend.content.ContentModels.ExerciseRecord;
import com.example.backend.identity.CurrentUser;
import com.example.backend.learning.dto.SessionDtos.Answer;
import com.example.backend.learning.dto.SessionDtos.AnswerRequest;
import com.example.backend.learning.dto.SessionDtos.AnswerResponse;
import com.example.backend.learning.dto.SessionDtos.Progress;
import com.example.backend.learning.entity.LearningEnums.SessionMode;
import com.example.backend.learning.entity.LearningEnums.SessionState;
import com.example.backend.learning.entity.LessonSession;
import com.example.backend.learning.entity.SessionAnswer;
import com.example.backend.learning.entity.UserStats;
import com.example.backend.learning.repository.LessonSessionRepository;
import com.example.backend.learning.repository.SessionAnswerRepository;
import com.example.backend.learning.service.AnswerGrader.GradeResult;
import com.example.backend.shared.exception.ApiException;
import com.example.backend.shared.exception.ErrorCode;
import com.example.backend.shared.util.Texts;
import java.time.Clock;
import java.time.Duration;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Limit;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

/**
 * Chấm MỘT câu trả lời. Toàn bộ việc chấm nằm ở server; đáp án đúng chỉ được
 * tiết lộ trong phản hồi của chính request này, và chỉ khi trả lời sai.
 */
@Service
@RequiredArgsConstructor
public class AnswerService {

	private final LessonSessionRepository sessions;
	private final SessionAnswerRepository answers;
	private final ContentApi content;
	private final AnswerGrader grader;
	private final SessionPayloadBuilder payloads;
	private final StatsService stats;
	private final HeartService hearts;
	private final ObjectMapper objectMapper;
	private final Clock clock;

	@Transactional
	public AnswerResponse answer(CurrentUser user, long sessionId, AnswerRequest input) {
		// Khoá hàng phiên: hai câu trả lời của cùng một phiên được chấm tuần tự.
		LessonSession session = sessions.findOwnedForUpdate(sessionId, user.id())
				.orElseThrow(() -> ApiException.notFound("Khong tim thay phien hoc"));
		assertActive(session);
		assertExerciseBelongsToSession(session, input.exerciseId());

		ExerciseRecord exercise = content.loadActiveExercises(List.of(input.exerciseId())).get(input.exerciseId());
		if (exercise == null) {
			throw ApiException.notFound("Cau hoi khong ton tai");
		}
		GradeResult result = grader.grade(exercise, input.answer());

		// Câu này đã trả lời trong phiên chưa -> đánh dấu là lượt làm lại.
		boolean isRetry = answers.countBySessionIdAndExerciseId(sessionId, input.exerciseId()) > 0;
		SessionAnswer row = new SessionAnswer();
		row.setSessionId(sessionId);
		row.setExerciseId(input.exerciseId());
		row.setPosition((int) Math.min(255, answers.countBySessionId(sessionId) + 1));
		row.setCorrect(result.correct());
		row.setRetry(isRetry);
		row.setUserAnswer(serialize(input.answer()));
		row.setTimeTakenMs(input.timeMs() != null ? input.timeMs() : 0);
		row.setAnsweredAt(clock.instant());
		answers.saveAndFlush(row);

		// Bài luyện tập không trừ tim — đó là lý do nó tồn tại.
		UserStats userStats = stats.lockedStats(user.id());
		Integer heartsLeft = null;
		if (!result.correct() && session.getMode() != SessionMode.PRACTICE) {
			heartsLeft = hearts.loseHeart(userStats);
		} else {
			hearts.applyRegen(userStats);
		}

		long correctCount = answers.countDistinctCorrect(sessionId);
		int combo = currentCombo(sessionId);

		session.setCorrectCount((int) Math.min(255, correctCount));
		session.setWrongCount(session.getWrongCount() + (result.correct() ? 0 : 1));
		session.setHeartsLost(session.getHeartsLost() + (heartsLeft != null ? 1 : 0));
		session.setMaxCombo(Math.max(session.getMaxCombo(), Math.min(255, combo)));
		session.setDurationMs(Duration.between(session.getStartedAt(), clock.instant()).toSeconds() * 1000);

		// Hết tim giữa chừng -> phiên hỏng, không thể hoàn thành để lấy XP.
		if (heartsLeft != null && heartsLeft == 0) {
			session.setState(SessionState.FAILED);
		}

		return new AnswerResponse(
				result.correct(),
				result.correct() ? null : result.expected(),
				result.correct() ? null : exercise.explanation(),
				combo,
				new Progress(correctCount, session.getTotalExercises()),
				hearts.state(userStats),
				session.getState(),
				correctCount >= session.getTotalExercises());
	}

	static void assertActive(LessonSession session) {
		if (!session.isActive()) {
			throw new ApiException(HttpStatus.CONFLICT, ErrorCode.SESSION_NOT_ACTIVE,
					"Phien hoc da o trang thai \"" + session.getState().code() + "\"");
		}
	}

	/**
	 * Chặn việc gửi lên một exercise_id tuỳ ý. Không có bước này thì người dùng bốc
	 * câu dễ nhất của cả khoá và trả lời đúng đủ số lần để hoàn thành bất kỳ bài nào.
	 */
	private void assertExerciseBelongsToSession(LessonSession session, long exerciseId) {
		if (session.getLessonId() != null) {
			if (!content.lessonContainsExercise(session.getLessonId(), exerciseId)) {
				throw ApiException.badRequest("Cau hoi khong thuoc bai hoc nay");
			}
			return;
		}
		// Phiên luyện tập: câu phải thuộc một bài người học ĐÃ hoàn thành.
		if (!content.lessonsContainExercise(payloads.completedLessons(session.getUserId()), exerciseId)) {
			throw ApiException.badRequest("Cau hoi khong thuoc pham vi on tap cua ban");
		}
	}

	/** Chuỗi trả lời đúng liên tiếp tính tới câu mới nhất. */
	private int currentCombo(long sessionId) {
		int combo = 0;
		for (Boolean correct : answers.findRecentResults(sessionId, Limit.of(50))) {
			if (!Boolean.TRUE.equals(correct)) {
				break;
			}
			combo++;
		}
		return combo;
	}

	/** Lưu đáp án thô để sau này phân tích người học hay sai kiểu gì. */
	private String serialize(Answer answer) {
		if (answer.text() != null) {
			return Texts.truncate(answer.text(), 500);
		}
		Object value = answer.pairs() != null ? answer.pairs() : answer.optionIds() != null ? answer.optionIds() : List.of();
		return Texts.truncate(objectMapper.writeValueAsString(value), 500);
	}
}
