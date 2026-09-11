package com.example.backend.content.dto;

import com.example.backend.content.ExerciseType;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

/** DTO trả về của kho câu hỏi. */
public final class ExerciseAdminDtos {

	private ExerciseAdminDtos() {
	}

	public record CourseRef(int id, String title) {
	}

	public record ExerciseSummary(
			long id,
			String type,
			String promptText,
			String instruction,
			int difficulty,
			boolean isActive,
			int attempts,
			int correct,
			long usedIn) {
	}

	public record ExerciseListResponse(CourseRef course, List<ExerciseSummary> exercises) {
	}

	/**
	 * Câu hỏi ở đúng hình dạng form soạn bài đang dùng, KÈM ĐÁP ÁN — chỉ trả ở
	 * /api/admin. Các trường riêng theo dạng bài vắng mặt khi không áp dụng.
	 */
	public record ExerciseEditorDto(
			long id,
			int courseId,
			ExerciseType type,
			String promptTranslation,
			String instruction,
			String explanation,
			int difficulty,
			boolean isActive,
			@JsonInclude(JsonInclude.Include.NON_NULL) String promptText,
			@JsonInclude(JsonInclude.Include.NON_NULL) List<String> tokens,
			@JsonInclude(JsonInclude.Include.NON_NULL) List<String> distractors,
			@JsonInclude(JsonInclude.Include.NON_NULL) List<EditorPair> pairs,
			@JsonInclude(JsonInclude.Include.NON_NULL) List<EditorChoice> choices) {
	}

	public record EditorPair(String left, String right) {
	}

	@JsonInclude(JsonInclude.Include.NON_NULL)
	public record EditorChoice(String label, Long imageAssetId, boolean isCorrect) {
	}

	public record UsedIn(int lessonId, String title) {
	}

	public record ExerciseDetailResponse(ExerciseEditorDto exercise, List<UsedIn> usedIn) {
	}
}
