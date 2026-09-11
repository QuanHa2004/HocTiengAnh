package com.example.backend.content.dto;

import com.example.backend.content.LessonType;
import com.example.backend.shared.util.Texts;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.List;

/** DTO của chặng / phần / bài trong khu quản trị. */
public final class StructureDtos {

	private StructureDtos() {
	}

	private static final String HEX = "^#[0-9A-Fa-f]{6}$";
	private static final String HEX_MESSAGE = "Mã màu phải dạng #RRGGBB";
	private static final String REQUIRED = "Không được để trống";

	public record CreateSectionRequest(
			@NotNull @Positive Integer courseId,
			@NotBlank(message = REQUIRED) @Size(max = 120) String title,
			@Size(max = 255) String subtitle,
			@Pattern(regexp = HEX, message = HEX_MESSAGE) String colorHex,
			Boolean isPublished) {

		public CreateSectionRequest {
			title = Texts.trim(title);
			subtitle = Texts.trim(subtitle);
		}
	}

	public record UpdateSectionRequest(
			@Size(min = 1, max = 120, message = REQUIRED) String title,
			@Size(max = 255) String subtitle,
			@Pattern(regexp = HEX, message = HEX_MESSAGE) String colorHex,
			Boolean isPublished,
			@Min(1) @Max(999) Integer position) {

		public UpdateSectionRequest {
			title = Texts.trim(title);
			subtitle = Texts.trim(subtitle);
		}
	}

	public record CreateUnitRequest(
			@NotNull @Positive Integer sectionId,
			@NotBlank(message = REQUIRED) @Size(max = 120) String title,
			@Size(max = 255) String description,
			@Pattern(regexp = HEX, message = HEX_MESSAGE) String colorHex,
			Boolean isPublished) {

		public CreateUnitRequest {
			title = Texts.trim(title);
			description = Texts.trim(description);
		}
	}

	public record UpdateUnitRequest(
			@Size(min = 1, max = 120, message = REQUIRED) String title,
			@Size(max = 255) String description,
			@Pattern(regexp = HEX, message = HEX_MESSAGE) String colorHex,
			Boolean isPublished,
			@Min(1) @Max(999) Integer position) {

		public UpdateUnitRequest {
			title = Texts.trim(title);
			description = Texts.trim(description);
		}
	}

	public record CreateLessonRequest(
			@NotNull @Positive Integer unitId,
			@Size(max = 120) String title,
			LessonType lessonType,
			@Min(1) @Max(100) Integer xpReward,
			Boolean isPublished) {

		public CreateLessonRequest {
			title = Texts.trimToNull(title);
		}
	}

	public record UpdateLessonRequest(
			@Size(max = 120) String title,
			LessonType lessonType,
			@Min(1) @Max(100) Integer xpReward,
			Boolean isPublished,
			@Min(1) @Max(999) Integer position) {

		public UpdateLessonRequest {
			title = Texts.trim(title);
		}
	}

	/** Đặt lại TOÀN BỘ danh sách câu hỏi của một bài, theo đúng thứ tự gửi lên. */
	public record SetLessonExercisesRequest(@NotNull @Size(max = 30) List<@NotNull @Positive Long> exerciseIds) {
	}

	public record LessonDetailResponse(LessonDetail lesson, List<AttachedExercise> exercises) {
	}

	public record LessonDetail(int id, int courseId, int unitId, String unitTitle, String courseTitle,
			int position, String title, LessonType lessonType, int xpReward, boolean isPublished) {
	}

	public record AttachedExercise(long id, int position, String type, String promptText, String instruction,
			int difficulty, boolean isActive) {
	}
}
