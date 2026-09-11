package com.example.backend.learning.service;

import com.example.backend.content.ContentApi;
import com.example.backend.content.ContentModels.ExerciseRecord;
import com.example.backend.learning.dto.ClientExercise;
import com.example.backend.learning.dto.SessionDtos.SessionPayload;
import com.example.backend.learning.entity.LearningEnums.ProgressStatus;
import com.example.backend.learning.entity.LessonSession;
import com.example.backend.learning.mapper.LearningMapper;
import com.example.backend.learning.repository.SessionAnswerRepository;
import com.example.backend.learning.repository.UserLessonProgressRepository;
import com.example.backend.shared.util.SeededRandom;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/** Dựng danh sách câu hỏi (đã lọc đáp án) của một phiên. */
@Component
@RequiredArgsConstructor
class SessionPayloadBuilder {

	private final ContentApi content;
	private final UserLessonProgressRepository lessonProgress;
	private final SessionAnswerRepository answers;
	private final ExercisePresenter presenter;
	private final LearningMapper mapper;

	SessionPayload build(LessonSession session) {
		List<Long> ids = exerciseIds(session);
		Map<Long, ExerciseRecord> records = content.loadActiveExercises(ids);

		List<ClientExercise> exercises = ids.stream()
				.map(records::get)
				.filter(Objects::nonNull)
				.map(r -> presenter.toClient(r, SeededRandom.seedFor(session.getId(), r.id())))
				.toList();

		return new SessionPayload(mapper.toSummary(session), exercises,
				answers.findCorrectExerciseIds(session.getId()), null, null);
	}

	/**
	 * Câu hỏi của phiên.
	 *
	 * Bài thường: lấy thẳng theo lesson_exercises. Bài luyện tập: sinh động từ những
	 * bài người học đã xong, và schema KHÔNG lưu danh sách đó — thay vì thêm bảng,
	 * ta bốc lại bằng phép xáo có hạt giống là chính id phiên: cùng một phiên luôn
	 * cho ra đúng cùng một danh sách, nên tải lại trang giữa bài vẫn học tiếp được.
	 */
	List<Long> exerciseIds(LessonSession session) {
		if (session.getLessonId() != null) {
			return content.lessonExerciseIds(session.getLessonId(), session.getTotalExercises());
		}
		return SeededRandom.pick(practicePool(session.getUserId(), session.getCourseId()),
				session.getTotalExercises(), (int) (long) session.getId());
	}

	/** Kho câu cho bài luyện tập: mọi câu thuộc các bài người học đã hoàn thành. */
	List<Long> practicePool(long userId, int courseId) {
		return content.activeExerciseIdsOfLessons(courseId, completedLessons(userId));
	}

	List<Integer> completedLessons(long userId) {
		return lessonProgress.findLessonIdsByStatus(userId, ProgressStatus.COMPLETED);
	}
}
