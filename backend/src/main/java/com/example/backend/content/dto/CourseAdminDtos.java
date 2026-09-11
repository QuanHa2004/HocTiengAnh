package com.example.backend.content.dto;

import com.example.backend.content.LessonType;
import com.example.backend.content.entity.CourseStatus;
import com.example.backend.shared.util.Texts;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.List;

/** DTO của /api/admin/courses. */
public final class CourseAdminDtos {

	private CourseAdminDtos() {
	}

	public record AdminCourseDto(
			int id,
			String slug,
			String title,
			String description,
			String status,
			int position,
			long sectionCount,
			long unitCount,
			long lessonCount,
			long exerciseCount,
			long orphanCount) {
	}

	public record LanguageDto(int id, String code, String name, String flag) {
	}

	public record CourseListResponse(List<AdminCourseDto> courses, List<LanguageDto> languages) {
	}

	public record CreateCourseRequest(
			@NotNull
			@Size(min = 3, max = 64)
			@Pattern(regexp = "^[a-z0-9-]+$", message = "Chỉ dùng chữ thường, số và dấu gạch ngang")
			String slug,
			@NotBlank(message = "Không được để trống") @Size(max = 120) String title,
			@Size(max = 500) String description,
			@NotNull @Positive Integer fromLanguageId,
			@NotNull @Positive Integer learningLanguageId,
			CourseStatus status) {

		public CreateCourseRequest {
			slug = Texts.trim(slug);
			title = Texts.trim(title);
			description = Texts.trim(description);
		}
	}

	public record UpdateCourseRequest(
			@Size(min = 1, max = 120, message = "Không được để trống") String title,
			@Size(max = 500) String description,
			CourseStatus status,
			@Min(0) @Max(999) Integer position) {

		public UpdateCourseRequest {
			title = Texts.trim(title);
			description = Texts.trim(description);
		}
	}

	/* ----------------------------- Cây nội dung ----------------------------- */

	public record CourseTreeResponse(TreeCourse course, List<TreeSection> sections) {
	}

	public record TreeCourse(int id, String slug, String title, String description, String status,
			int contentVersion) {
	}

	public record TreeSection(int id, String title, String subtitle, int position, boolean isPublished,
			String colorHex, List<TreeUnit> units) {
	}

	public record TreeUnit(int id, String title, int position, boolean isPublished, String colorHex,
			List<TreeLesson> lessons) {
	}

	public record TreeLesson(int id, String title, int position, boolean isPublished, LessonType lessonType,
			long exerciseCount) {
	}
}
