package com.example.backend.content.service;

import com.example.backend.content.ExerciseType;
import com.example.backend.content.dto.ExerciseAdminDtos.CourseRef;
import com.example.backend.content.dto.ExerciseAdminDtos.ExerciseDetailResponse;
import com.example.backend.content.dto.ExerciseAdminDtos.ExerciseListResponse;
import com.example.backend.content.dto.ExerciseAdminDtos.UsedIn;
import com.example.backend.content.dto.ExerciseRequest;
import com.example.backend.content.entity.Course;
import com.example.backend.content.entity.Exercise;
import com.example.backend.content.mapper.AdminContentMapper;
import com.example.backend.content.repository.CourseRepository;
import com.example.backend.content.repository.ExerciseOptionRepository;
import com.example.backend.content.repository.ExerciseRepository;
import com.example.backend.content.repository.LessonExerciseRepository;
import com.example.backend.shared.exception.ApiException;
import com.example.backend.shared.persistence.CodedEnum;
import com.example.backend.shared.util.Texts;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Kho câu hỏi của khoá học. Câu hỏi được thêm vào KHO, chưa thuộc bài nào; gắn
 * vào bài là bước riêng (StructureAdminService.setExercises).
 */
@Service
@RequiredArgsConstructor
public class ExerciseAdminService {

	private final ExerciseRepository exercises;
	private final ExerciseOptionRepository options;
	private final LessonExerciseRepository lessonExercises;
	private final CourseRepository courses;
	private final ExerciseExpander expander;
	private final ExerciseInputValidator validator;
	private final AdminContentMapper mapper;

	/**
	 * @param type       lọc theo dạng bài (bỏ qua nếu không hợp lệ)
	 * @param q          tìm trong đề bài hoặc đáp án
	 * @param unusedOnly chỉ câu chưa gắn vào bài nào
	 * @param activeOnly chỉ câu đang bật (màn gắn câu vào bài)
	 */
	@Transactional(readOnly = true)
	public ExerciseListResponse list(Integer courseId, String type, String q, boolean unusedOnly, boolean activeOnly) {
		int id = courseId != null && courseId > 0 ? courseId : 0;
		Course course = courses.findById(id).orElse(null);
		String typeCode = validType(type);
		String query = Texts.trimToNull(q);

		var rows = exercises.search(id, typeCode, query == null ? null : "%" + query + "%", unusedOnly, activeOnly,
				activeOnly ? 500 : 300);
		return new ExerciseListResponse(
				course == null ? null : new CourseRef(course.getId(), course.getTitle()),
				rows.stream().map(mapper::toDto).toList());
	}

	/**
	 * Nội dung câu hỏi ở dạng form soạn bài. TRẢ VỀ ĐÁP ÁN ĐÚNG — ngược hẳn các
	 * endpoint dành cho học viên — nên chỉ nằm dưới /api/admin.
	 */
	@Transactional(readOnly = true)
	public ExerciseDetailResponse detail(long exerciseId) {
		Exercise exercise = find(exerciseId);
		var usedIn = lessonExercises.findUsage(exerciseId).stream()
				.map(u -> new UsedIn(u.getLessonId(), u.getTitle() != null ? u.getTitle() : "Bài " + u.getPosition()))
				.toList();
		return new ExerciseDetailResponse(
				expander.toEditor(exercise, options.findByExerciseIdOrderByPositionAsc(exerciseId)), usedIn);
	}

	@Transactional
	public long create(ExerciseRequest input) {
		validator.validate(input);
		if (!courses.existsById(input.courseId())) {
			throw ApiException.notFound("Khong tim thay khoa hoc");
		}

		Exercise exercise = new Exercise();
		exercise.setCourseId(input.courseId());
		expander.applyTo(exercise, input);
		exercises.saveAndFlush(exercise);
		options.saveAll(expander.optionsFor(exercise.getId(), input));
		courses.bumpContentVersion(input.courseId());
		return exercise.getId();
	}

	/**
	 * Ghi đè toàn bộ câu hỏi. Option cũ bị XOÁ HẾT rồi chèn lại: sửa từng hàng sẽ
	 * vướng UNIQUE (exercise_id, position) khi người soạn đảo thứ tự thẻ, mà mỗi
	 * câu chỉ có khoảng 4-12 option.
	 *
	 * session_answers cố ý không có khoá ngoại tới exercises, nên lịch sử làm bài
	 * của học viên không bị ảnh hưởng khi câu hỏi đổi nội dung.
	 */
	@Transactional
	public void update(long exerciseId, ExerciseRequest input) {
		validator.validate(input);
		Exercise exercise = find(exerciseId);
		if (!input.courseId().equals(exercise.getCourseId())) {
			throw ApiException.badRequest("Khong the chuyen cau hoi sang khoa hoc khac");
		}

		expander.applyTo(exercise, input);
		exercises.saveAndFlush(exercise);
		options.deleteByExerciseId(exerciseId);
		options.saveAllAndFlush(expander.optionsFor(exerciseId, input));
		courses.bumpContentVersion(exercise.getCourseId());
	}

	/**
	 * Chỉ xoá được câu chưa gắn vào bài nào. Bắt gỡ thủ công là cố ý: xoá ngầm một
	 * câu đang nằm trong bài sẽ làm bài đó ngắn đi mà người soạn không hay.
	 */
	@Transactional
	public void delete(long exerciseId) {
		Exercise exercise = find(exerciseId);
		if (lessonExercises.countByExerciseId(exerciseId) > 0) {
			throw ApiException.conflict("Cau hoi dang duoc dung trong bai hoc. Hay go khoi bai truoc khi xoa.");
		}
		exercises.delete(exercise);
		courses.bumpContentVersion(exercise.getCourseId());
	}

	private Exercise find(long exerciseId) {
		return exercises.findById(exerciseId).orElseThrow(() -> ApiException.notFound("Khong tim thay cau hoi"));
	}

	private static String validType(String type) {
		if (type == null || type.isBlank()) {
			return null;
		}
		try {
			return CodedEnum.fromCode(ExerciseType.class, type).code();
		} catch (IllegalArgumentException exception) {
			return null;
		}
	}
}
