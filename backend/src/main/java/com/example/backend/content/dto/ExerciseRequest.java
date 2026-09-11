package com.example.backend.content.dto;

import com.example.backend.content.ExerciseType;
import com.example.backend.shared.util.Texts;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonSubTypes;
import com.fasterxml.jackson.annotation.JsonTypeInfo;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * Payload soạn câu hỏi — mỗi dạng bài một hình dạng riêng, phân biệt bằng trường
 * {@code type} (tương đương discriminatedUnion của zod ở bản cũ).
 *
 * API nhận dữ liệu theo cách người soạn NGHĨ (tokens, pairs, choices) chứ không
 * theo cách database lưu (role, pair_key, position). Server tự khai triển — xem
 * ExerciseExpander.
 */
@JsonTypeInfo(use = JsonTypeInfo.Id.NAME, property = "type")
@JsonSubTypes({
		@JsonSubTypes.Type(value = ExerciseRequest.WordBank.class, name = "word_bank"),
		@JsonSubTypes.Type(value = ExerciseRequest.MatchingPairs.class, name = "matching_pairs"),
		@JsonSubTypes.Type(value = ExerciseRequest.PictureSelection.class, name = "picture_selection"),
		@JsonSubTypes.Type(value = ExerciseRequest.FillBlank.class, name = "fill_blank")
})
public sealed interface ExerciseRequest {

	String REQUIRED = "Không được để trống";

	Integer courseId();

	String promptTranslation();

	String instruction();

	String explanation();

	Integer difficulty();

	Boolean isActive();

	@JsonIgnore
	ExerciseType type();

	/**
	 * Xếp câu. Thứ tự phần tử trong {@code tokens} CHÍNH LÀ đáp án. Chấm bài so
	 * theo id của từng thẻ, nên hai thẻ trùng chữ sẽ khiến người học bấm đúng mà
	 * vẫn bị chấm sai — ExerciseInputValidator chặn trường hợp đó.
	 */
	record WordBank(
			@NotNull @Positive Integer courseId,
			@NotBlank(message = "Cần có câu tiếng Việt cần dịch") @Size(max = 500) String promptText,
			@Size(max = 500) String promptTranslation,
			@Size(max = 150) String instruction,
			@Size(max = 500) String explanation,
			@Min(1) @Max(5) Integer difficulty,
			Boolean isActive,
			@NotNull @Size(min = 2, max = 12, message = "Cần từ 2 đến 12 thẻ")
			List<@NotBlank(message = REQUIRED) @Size(max = 255) String> tokens,
			@Size(max = 8) List<@NotBlank(message = REQUIRED) @Size(max = 255) String> distractors)
			implements ExerciseRequest {

		public WordBank {
			promptText = Texts.trim(promptText);
			promptTranslation = Texts.trimToNull(promptTranslation);
			instruction = Texts.trimToNull(instruction);
			explanation = Texts.trimToNull(explanation);
			tokens = Texts.trimAll(tokens);
			distractors = distractors == null ? List.of() : Texts.trimAll(distractors);
		}

		@Override
		public ExerciseType type() {
			return ExerciseType.WORD_BANK;
		}
	}

	record MatchingPairs(
			@NotNull @Positive Integer courseId,
			@Size(max = 500) String promptTranslation,
			@Size(max = 150) String instruction,
			@Size(max = 500) String explanation,
			@Min(1) @Max(5) Integer difficulty,
			Boolean isActive,
			@NotNull @Size(min = 3, max = 6, message = "Cần từ 3 đến 6 cặp") List<@NotNull @Valid Pair> pairs)
			implements ExerciseRequest {

		public MatchingPairs {
			promptTranslation = Texts.trimToNull(promptTranslation);
			instruction = Texts.trimToNull(instruction);
			explanation = Texts.trimToNull(explanation);
		}

		@Override
		public ExerciseType type() {
			return ExerciseType.MATCHING_PAIRS;
		}
	}

	record Pair(
			@NotBlank(message = REQUIRED) @Size(max = 255) String left,
			@NotBlank(message = REQUIRED) @Size(max = 255) String right) {

		public Pair {
			left = Texts.trim(left);
			right = Texts.trim(right);
		}
	}

	record PictureSelection(
			@NotNull @Positive Integer courseId,
			@NotBlank(message = "Cần có từ tiếng Việt cần hỏi") @Size(max = 500) String promptText,
			@Size(max = 500) String promptTranslation,
			@Size(max = 150) String instruction,
			@Size(max = 500) String explanation,
			@Min(1) @Max(5) Integer difficulty,
			Boolean isActive,
			@NotNull @Size(min = 2, max = 4) List<@NotNull @Valid PictureChoice> choices)
			implements ExerciseRequest {

		public PictureSelection {
			promptText = Texts.trim(promptText);
			promptTranslation = Texts.trimToNull(promptTranslation);
			instruction = Texts.trimToNull(instruction);
			explanation = Texts.trimToNull(explanation);
		}

		@Override
		public ExerciseType type() {
			return ExerciseType.PICTURE_SELECTION;
		}
	}

	record PictureChoice(
			@NotBlank(message = REQUIRED) @Size(max = 255) String label,
			@NotNull(message = "Mỗi lựa chọn phải có ảnh") @Positive(message = "Mỗi lựa chọn phải có ảnh")
			Long imageAssetId,
			@NotNull Boolean isCorrect) {

		public PictureChoice {
			label = Texts.trim(label);
		}
	}

	record FillBlank(
			@NotNull @Positive Integer courseId,
			@NotBlank(message = REQUIRED) @Size(max = 500) String promptText,
			@Size(max = 500) String promptTranslation,
			@Size(max = 150) String instruction,
			@Size(max = 500) String explanation,
			@Min(1) @Max(5) Integer difficulty,
			Boolean isActive,
			@NotNull @Size(min = 2, max = 4) List<@NotNull @Valid TextChoice> choices)
			implements ExerciseRequest {

		public FillBlank {
			promptText = Texts.trim(promptText);
			promptTranslation = Texts.trimToNull(promptTranslation);
			instruction = Texts.trimToNull(instruction);
			explanation = Texts.trimToNull(explanation);
		}

		@Override
		public ExerciseType type() {
			return ExerciseType.FILL_BLANK;
		}
	}

	record TextChoice(@NotBlank(message = REQUIRED) @Size(max = 255) String label, @NotNull Boolean isCorrect) {

		public TextChoice {
			label = Texts.trim(label);
		}
	}
}
