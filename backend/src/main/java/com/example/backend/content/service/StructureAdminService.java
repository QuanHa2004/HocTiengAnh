package com.example.backend.content.service;

import com.example.backend.content.LearnerActivityProbe;
import com.example.backend.content.LessonType;
import com.example.backend.content.dto.StructureDtos.CreateLessonRequest;
import com.example.backend.content.dto.StructureDtos.CreateSectionRequest;
import com.example.backend.content.dto.StructureDtos.CreateUnitRequest;
import com.example.backend.content.dto.StructureDtos.LessonDetailResponse;
import com.example.backend.content.dto.StructureDtos.UpdateLessonRequest;
import com.example.backend.content.dto.StructureDtos.UpdateSectionRequest;
import com.example.backend.content.dto.StructureDtos.UpdateUnitRequest;
import com.example.backend.content.entity.Lesson;
import com.example.backend.content.entity.LessonExercise;
import com.example.backend.content.entity.Section;
import com.example.backend.content.entity.Unit;
import com.example.backend.content.mapper.AdminContentMapper;
import com.example.backend.content.repository.CourseRepository;
import com.example.backend.content.repository.ExerciseRepository;
import com.example.backend.content.repository.LessonExerciseRepository;
import com.example.backend.content.repository.LessonRepository;
import com.example.backend.content.repository.SectionRepository;
import com.example.backend.content.repository.UnitRepository;
import com.example.backend.shared.exception.ApiException;
import com.example.backend.shared.web.Patch;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Chặng, phần, bài học.
 *
 * Mọi thao tác ghi đều tăng content_version của khoá trong CÙNG transaction, và
 * {@code position} luôn do server tính (MAX + 1) chứ không nhận từ client.
 */
@Service
@RequiredArgsConstructor
public class StructureAdminService {

	private final CourseRepository courses;
	private final SectionRepository sections;
	private final UnitRepository units;
	private final LessonRepository lessons;
	private final LessonExerciseRepository lessonExercises;
	private final ExerciseRepository exercises;
	private final AdminContentMapper mapper;
	private final List<LearnerActivityProbe> activityProbes;

	/* -------------------------------- Chặng -------------------------------- */

	@Transactional
	public int createSection(CreateSectionRequest input) {
		if (!courses.existsById(input.courseId())) {
			throw ApiException.notFound("Khong tim thay khoa hoc");
		}
		Section section = new Section();
		section.setCourseId(input.courseId());
		section.setPosition(sections.nextPosition(input.courseId()));
		section.setTitle(input.title());
		section.setSubtitle(input.subtitle());
		section.setColorHex(input.colorHex() != null ? input.colorHex() : "#58CC02");
		section.setPublished(Boolean.TRUE.equals(input.isPublished()));
		sections.save(section);
		courses.bumpContentVersion(input.courseId());
		return section.getId();
	}

	@Transactional
	public void updateSection(int sectionId, Patch<UpdateSectionRequest> patch) {
		patch.requireAny("title", "subtitle", "colorHex", "isPublished", "position");
		patch.rejectNulls("title", "colorHex", "isPublished", "position");
		UpdateSectionRequest input = patch.value();
		Section section = findSection(sectionId);

		if (patch.has("title")) {
			section.setTitle(input.title());
		}
		if (patch.has("subtitle")) {
			section.setSubtitle(input.subtitle());
		}
		if (patch.has("colorHex")) {
			section.setColorHex(input.colorHex());
		}
		if (patch.has("isPublished")) {
			section.setPublished(input.isPublished());
		}
		if (patch.has("position")) {
			section.setPosition(input.position());
		}
		courses.bumpContentVersion(section.getCourseId());
	}

	/**
	 * Xoá chặng và mọi thứ bên trong — chặn nếu đã có học viên làm bài trong đó.
	 * Bỏ xuất bản đạt mục đích tương tự mà không phá dữ liệu.
	 */
	@Transactional
	public void deleteSection(int sectionId) {
		Section section = findSection(sectionId);
		if (progressCount(lessons.findIdsBySectionId(sectionId)) > 0) {
			throw ApiException.conflict("Da co hoc vien hoc trong chang nay. Hay bo xuat ban thay vi xoa.");
		}
		sections.delete(section);
		courses.bumpContentVersion(section.getCourseId());
	}

	/* --------------------------------- Phần -------------------------------- */

	/** units.course_id là cột phi chuẩn hoá — suy ra từ chặng cha, không nhận từ client. */
	@Transactional
	public int createUnit(CreateUnitRequest input) {
		Section section = sections.findById(input.sectionId())
				.orElseThrow(() -> ApiException.notFound("Khong tim thay chang hoc"));
		Unit unit = new Unit();
		unit.setCourseId(section.getCourseId());
		unit.setSectionId(section.getId());
		unit.setPosition(units.nextPosition(section.getId()));
		unit.setTitle(input.title());
		unit.setDescription(input.description());
		unit.setColorHex(input.colorHex() != null ? input.colorHex() : "#58CC02");
		unit.setPublished(Boolean.TRUE.equals(input.isPublished()));
		units.save(unit);
		courses.bumpContentVersion(section.getCourseId());
		return unit.getId();
	}

	@Transactional
	public void updateUnit(int unitId, Patch<UpdateUnitRequest> patch) {
		patch.requireAny("title", "description", "colorHex", "isPublished", "position");
		patch.rejectNulls("title", "colorHex", "isPublished", "position");
		UpdateUnitRequest input = patch.value();
		Unit unit = findUnit(unitId);

		if (patch.has("title")) {
			unit.setTitle(input.title());
		}
		if (patch.has("description")) {
			unit.setDescription(input.description());
		}
		if (patch.has("colorHex")) {
			unit.setColorHex(input.colorHex());
		}
		if (patch.has("isPublished")) {
			unit.setPublished(input.isPublished());
		}
		if (patch.has("position")) {
			unit.setPosition(input.position());
		}
		courses.bumpContentVersion(unit.getCourseId());
	}

	@Transactional
	public void deleteUnit(int unitId) {
		Unit unit = findUnit(unitId);
		if (progressCount(lessons.findIdsByUnitId(unitId)) > 0) {
			throw ApiException.conflict("Da co hoc vien hoc phan nay. Hay bo xuat ban thay vi xoa.");
		}
		units.delete(unit);
		courses.bumpContentVersion(unit.getCourseId());
	}

	/* --------------------------------- Bài --------------------------------- */

	/**
	 * Thêm bài vào cuối phần. exercise_count tạm để 1; nó được đặt lại bằng đúng
	 * số câu khi người soạn lưu danh sách câu hỏi (setExercises).
	 */
	@Transactional
	public int createLesson(CreateLessonRequest input) {
		Unit unit = units.findById(input.unitId()).orElseThrow(() -> ApiException.notFound("Khong tim thay phan hoc"));
		Lesson lesson = new Lesson();
		lesson.setCourseId(unit.getCourseId());
		lesson.setUnitId(unit.getId());
		lesson.setPosition(lessons.nextPosition(unit.getId()));
		lesson.setTitle(input.title());
		lesson.setLessonType(input.lessonType() != null ? input.lessonType() : LessonType.LESSON);
		lesson.setXpReward(input.xpReward() != null ? input.xpReward() : 10);
		lesson.setPublished(Boolean.TRUE.equals(input.isPublished()));
		lessons.save(lesson);
		units.syncLessonCount(unit.getId());
		courses.bumpContentVersion(unit.getCourseId());
		return lesson.getId();
	}

	/** Thông tin bài kèm danh sách câu hỏi đã gắn. */
	@Transactional(readOnly = true)
	public LessonDetailResponse lessonDetail(int lessonId) {
		var info = lessons.findInfo(lessonId).orElseThrow(() -> ApiException.notFound("Khong tim thay bai hoc"));
		return new LessonDetailResponse(mapper.toLessonDetail(info),
				lessonExercises.findAttached(lessonId).stream().map(mapper::toDto).toList());
	}

	@Transactional
	public void updateLesson(int lessonId, Patch<UpdateLessonRequest> patch) {
		patch.requireAny("title", "lessonType", "xpReward", "isPublished", "position");
		patch.rejectNulls("lessonType", "xpReward", "isPublished", "position");
		UpdateLessonRequest input = patch.value();
		Lesson lesson = findLesson(lessonId);

		if (patch.has("title")) {
			lesson.setTitle(input.title());
		}
		if (patch.has("lessonType")) {
			lesson.setLessonType(input.lessonType());
		}
		if (patch.has("xpReward")) {
			lesson.setXpReward(input.xpReward());
		}
		if (patch.has("isPublished")) {
			lesson.setPublished(input.isPublished());
		}
		if (patch.has("position")) {
			lesson.setPosition(input.position());
		}
		// units.lesson_count chỉ đếm bài ĐÃ xuất bản, nên đổi is_published là phải
		// đếm lại. syncLessonCount tự flush thay đổi của lesson trước khi đếm.
		units.syncLessonCount(lesson.getUnitId());
		courses.bumpContentVersion(lesson.getCourseId());
	}

	@Transactional
	public void deleteLesson(int lessonId) {
		Lesson lesson = findLesson(lessonId);
		if (progressCount(List.of(lessonId)) > 0) {
			throw ApiException.conflict("Da co hoc vien lam bai nay. Hay bo xuat ban thay vi xoa.");
		}
		// Chỉ xoá bài và các dòng lesson_exercises (CASCADE). Bản thân câu hỏi vẫn
		// nằm trong kho dùng chung — có thể đang được bài khác dùng.
		lessons.delete(lesson);
		units.syncLessonCount(lesson.getUnitId());
		courses.bumpContentVersion(lesson.getCourseId());
	}

	/**
	 * Đặt lại TOÀN BỘ danh sách câu hỏi của bài.
	 *
	 * Cố ý "thay cả danh sách" thay vì attach/detach/reorder riêng lẻ: khoá chính
	 * (lesson_id, position) khiến chỉ cần đổi chỗ hai câu là đụng khoá giữa chừng.
	 * Xoá sạch rồi chèn lại trong một transaction thì không có trạng thái dở dang.
	 */
	@Transactional
	public int setExercises(int lessonId, List<Long> exerciseIds) {
		Lesson lesson = findLesson(lessonId);

		if (new HashSet<>(exerciseIds).size() != exerciseIds.size()) {
			throw ApiException.badRequest("Mot cau hoi khong the xuat hien hai lan trong cung mot bai");
		}
		// Câu phải thuộc đúng khoá này. Gắn nhầm câu của khoá khác thì bài luyện tập
		// (vốn lọc theo course_id) sẽ bỏ sót nó một cách khó hiểu.
		if (!exerciseIds.isEmpty()
				&& exercises.findIdsInCourse(exerciseIds, lesson.getCourseId()).size() != exerciseIds.size()) {
			throw ApiException.badRequest("Co cau hoi khong ton tai hoac khong thuoc khoa hoc nay");
		}

		lessonExercises.deleteByLessonId(lessonId);
		List<LessonExercise> rows = new ArrayList<>();
		for (int i = 0; i < exerciseIds.size(); i++) {
			rows.add(new LessonExercise(lessonId, i + 1, exerciseIds.get(i)));
		}
		lessonExercises.saveAllAndFlush(rows);

		lessons.syncExerciseCount(lessonId);
		courses.bumpContentVersion(lesson.getCourseId());
		return exerciseIds.size();
	}

	private long progressCount(List<Integer> lessonIds) {
		if (lessonIds.isEmpty()) {
			return 0;
		}
		return activityProbes.stream().mapToLong(p -> p.progressCount(lessonIds)).sum();
	}

	private Section findSection(int id) {
		return sections.findById(id).orElseThrow(() -> ApiException.notFound("Khong tim thay chang hoc"));
	}

	private Unit findUnit(int id) {
		return units.findById(id).orElseThrow(() -> ApiException.notFound("Khong tim thay phan hoc"));
	}

	private Lesson findLesson(int id) {
		return lessons.findById(id).orElseThrow(() -> ApiException.notFound("Khong tim thay bai hoc"));
	}
}
