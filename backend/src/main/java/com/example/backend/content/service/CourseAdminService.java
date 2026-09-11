package com.example.backend.content.service;

import com.example.backend.content.LearnerActivityProbe;
import com.example.backend.content.dto.CourseAdminDtos.CourseListResponse;
import com.example.backend.content.dto.CourseAdminDtos.CourseTreeResponse;
import com.example.backend.content.dto.CourseAdminDtos.CreateCourseRequest;
import com.example.backend.content.dto.CourseAdminDtos.TreeLesson;
import com.example.backend.content.dto.CourseAdminDtos.TreeSection;
import com.example.backend.content.dto.CourseAdminDtos.TreeUnit;
import com.example.backend.content.dto.CourseAdminDtos.UpdateCourseRequest;
import com.example.backend.content.entity.Course;
import com.example.backend.content.entity.CourseStatus;
import com.example.backend.content.mapper.AdminContentMapper;
import com.example.backend.content.repository.CourseRepository;
import com.example.backend.content.repository.LanguageRepository;
import com.example.backend.content.repository.SectionRepository;
import com.example.backend.content.repository.SectionRepository.TreeRow;
import com.example.backend.shared.exception.ApiException;
import com.example.backend.shared.web.Patch;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class CourseAdminService {

	private final CourseRepository courses;
	private final LanguageRepository languages;
	private final SectionRepository sections;
	private final AdminContentMapper mapper;
	private final List<LearnerActivityProbe> activityProbes;

	/**
	 * Danh sách khoá học kèm số liệu tổng hợp. Khác /api/courses: trả CẢ khoá nháp
	 * và lưu trữ, kèm danh sách ngôn ngữ để form tạo khoá không phải gọi thêm.
	 */
	@Transactional(readOnly = true)
	public CourseListResponse list() {
		return new CourseListResponse(
				courses.adminOverview().stream().map(mapper::toDto).toList(),
				languages.findByActiveTrueOrderByIdAsc().stream().map(mapper::toDto).toList());
	}

	/** Tạo khoá học mới, mặc định ở trạng thái nháp. */
	@Transactional
	public int create(CreateCourseRequest input) {
		if (courses.existsBySlug(input.slug())) {
			throw ApiException.conflict("Slug nay da duoc dung");
		}
		if (!languages.existsById(input.fromLanguageId()) || !languages.existsById(input.learningLanguageId())) {
			throw ApiException.validation("learningLanguageId", "Ngôn ngữ không tồn tại");
		}

		Course course = new Course();
		course.setSlug(input.slug());
		course.setFromLanguageId(input.fromLanguageId());
		course.setLearningLanguageId(input.learningLanguageId());
		course.setTitle(input.title());
		course.setDescription(input.description());
		course.setStatus(input.status() != null ? input.status() : CourseStatus.DRAFT);
		course.setPosition(courses.nextPosition());
		return courses.save(course).getId();
	}

	@Transactional
	public void update(int courseId, Patch<UpdateCourseRequest> patch) {
		patch.requireAny("title", "description", "status", "position");
		patch.rejectNulls("title", "status", "position");
		UpdateCourseRequest input = patch.value();

		Course course = find(courseId);
		if (patch.has("title")) {
			course.setTitle(input.title());
		}
		if (patch.has("description")) {
			course.setDescription(input.description());
		}
		if (patch.has("status")) {
			course.setStatus(input.status());
		}
		if (patch.has("position")) {
			course.setPosition(input.position());
		}
		course.setContentVersion(course.getContentVersion() + 1);
	}

	/**
	 * Chỉ cho xoá khi CHƯA có ai ghi danh. Khoá ngoại của tiến độ học để CASCADE,
	 * nên xoá khoá học sẽ cuốn theo toàn bộ tiến độ của học viên. Chuyển sang
	 * "archived" đạt cùng mục đích mà dữ liệu học tập còn nguyên.
	 */
	@Transactional
	public void delete(int courseId) {
		Course course = find(courseId);
		long learners = activityProbes.stream().mapToLong(p -> p.enrollmentCount(courseId)).sum();
		if (learners > 0) {
			throw ApiException.conflict(
					"Da co hoc vien ghi danh khoa nay. Hay chuyen sang trang thai 'archived' thay vi xoa.");
		}
		courses.delete(course);
	}

	/** Toàn bộ cây nội dung — giao diện gọi lại sau mỗi lần thêm/sửa/xoá để vẽ lại cây. */
	@Transactional(readOnly = true)
	public CourseTreeResponse tree(int courseId) {
		Course course = find(courseId);

		Map<Integer, SectionBuilder> byId = new LinkedHashMap<>();
		for (TreeRow r : sections.findTree(courseId)) {
			SectionBuilder section = byId.computeIfAbsent(r.getSectionId(), id -> new SectionBuilder(r));
			if (r.getUnitId() == null) {
				continue;
			}
			UnitBuilder unit = section.units.computeIfAbsent(r.getUnitId(), id -> new UnitBuilder(r));
			if (r.getLessonId() == null) {
				continue;
			}
			unit.lessons.add(new TreeLesson(r.getLessonId(), r.getLessonTitle(),
					Objects.requireNonNullElse(r.getLessonPosition(), 0), Boolean.TRUE.equals(r.getLessonPublished()),
					mapper.toLessonType(Objects.requireNonNullElse(r.getLessonType(), "lesson")),
					Objects.requireNonNullElse(r.getAttached(), 0L)));
		}

		return new CourseTreeResponse(mapper.toTreeCourse(course),
				byId.values().stream().map(SectionBuilder::build).toList());
	}

	Course find(int courseId) {
		return courses.findById(courseId).orElseThrow(() -> ApiException.notFound("Khong tim thay khoa hoc"));
	}

	private static final class SectionBuilder {
		final TreeRow row;
		final Map<Integer, UnitBuilder> units = new LinkedHashMap<>();

		SectionBuilder(TreeRow row) {
			this.row = row;
		}

		TreeSection build() {
			return new TreeSection(row.getSectionId(), row.getSectionTitle(), row.getSectionSubtitle(),
					row.getSectionPosition(), Boolean.TRUE.equals(row.getSectionPublished()), row.getSectionColor(),
					units.values().stream().map(UnitBuilder::build).toList());
		}
	}

	private static final class UnitBuilder {
		final TreeRow row;
		final List<TreeLesson> lessons = new ArrayList<>();

		UnitBuilder(TreeRow row) {
			this.row = row;
		}

		TreeUnit build() {
			return new TreeUnit(row.getUnitId(), Objects.requireNonNullElse(row.getUnitTitle(), ""),
					Objects.requireNonNullElse(row.getUnitPosition(), 0), Boolean.TRUE.equals(row.getUnitPublished()),
					Objects.requireNonNullElse(row.getUnitColor(), "#58CC02"), List.copyOf(lessons));
		}
	}
}
