package com.example.backend.content.service;

import com.example.backend.content.ExerciseType;
import com.example.backend.content.GraderType;
import com.example.backend.content.OptionRole;
import com.example.backend.content.dto.ExerciseAdminDtos.EditorChoice;
import com.example.backend.content.dto.ExerciseAdminDtos.EditorPair;
import com.example.backend.content.dto.ExerciseAdminDtos.ExerciseEditorDto;
import com.example.backend.content.dto.ExerciseRequest;
import com.example.backend.content.entity.Exercise;
import com.example.backend.content.entity.ExerciseOption;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/**
 * Lớp dịch giữa "cách người soạn bài nghĩ" và "cách database lưu".
 *
 * Bảng exercise_options dùng chung cho cả 4 dạng bài, phân biệt bằng role và
 * pair_key. Bắt người soạn tự điền role/pair_key/position là cách chắc chắn sinh
 * ra dữ liệu hỏng: một câu nối cặp thiếu vế phải, một câu chọn hình có hai đáp án
 * đúng — cả hai đều lọt qua ràng buộc của MySQL nhưng làm người học kẹt giữa bài.
 *
 * Đây là nơi DUY NHẤT biết cách bố trí role/pair_key. Vì cùng một chỗ sinh ra dữ
 * liệu mà bộ chấm (module học tập) sẽ đọc, mọi câu tạo qua khu quản trị chắc chắn
 * chấm được.
 */
@Component
class ExerciseExpander {

	/** Dòng hướng dẫn mặc định khi người soạn để trống. */
	private static final Map<ExerciseType, String> DEFAULT_INSTRUCTION = Map.of(
			ExerciseType.WORD_BANK, "Sắp xếp các thẻ thành câu đúng",
			ExerciseType.MATCHING_PAIRS, "Chọn cặp tương ứng",
			ExerciseType.PICTURE_SELECTION, "Chọn hình đúng",
			ExerciseType.FILL_BLANK, "Điền từ còn thiếu");

	/**
	 * grader KHÔNG cho người soạn chọn: mỗi dạng bài chỉ có đúng một cách chấm.
	 * Chọn tự do chỉ sinh ra tổ hợp sai (word_bank chấm bằng 'choice' thì không bao
	 * giờ đúng).
	 */
	private static GraderType graderFor(ExerciseType type) {
		return switch (type) {
			case WORD_BANK -> GraderType.TOKEN_ORDER;
			case MATCHING_PAIRS -> GraderType.SET_MATCH;
			case PICTURE_SELECTION, FILL_BLANK -> GraderType.CHOICE;
		};
	}

	/** Ghi các cột của câu hỏi từ payload. Không đụng tới course_id và thống kê. */
	void applyTo(Exercise exercise, ExerciseRequest input) {
		exercise.setType(input.type());
		exercise.setGrader(graderFor(input.type()));
		exercise.setPromptTranslation(input.promptTranslation());
		exercise.setInstruction(input.instruction() != null
				? input.instruction()
				: DEFAULT_INSTRUCTION.get(input.type()));
		exercise.setExplanation(input.explanation());
		exercise.setDifficulty(input.difficulty() != null ? input.difficulty() : 2);
		exercise.setActive(!Boolean.FALSE.equals(input.isActive()));
		exercise.setImageAssetId(null);
		exercise.setAnswerAlternatives(null);

		switch (input) {
			case ExerciseRequest.WordBank wb -> {
				exercise.setPromptText(wb.promptText());
				exercise.setCorrectAnswer(String.join(" ", wb.tokens()));
				exercise.setConfig(null);
			}
			case ExerciseRequest.MatchingPairs mp -> {
				exercise.setPromptText(null);
				exercise.setCorrectAnswer(null);
				exercise.setConfig("{\"pairCount\": " + mp.pairs().size() + "}");
			}
			case ExerciseRequest.PictureSelection ps -> {
				exercise.setPromptText(ps.promptText());
				exercise.setCorrectAnswer(ps.choices().stream()
						.filter(c -> c.isCorrect()).map(ExerciseRequest.PictureChoice::label).findFirst().orElse(null));
				exercise.setConfig(null);
			}
			case ExerciseRequest.FillBlank fb -> {
				exercise.setPromptText(fb.promptText());
				exercise.setCorrectAnswer(fb.choices().stream()
						.filter(c -> c.isCorrect()).map(ExerciseRequest.TextChoice::label).findFirst().orElse(null));
				exercise.setConfig("{\"blankIndex\": 1}");
			}
		}
	}

	/** Khai triển payload thành các hàng exercise_options. */
	List<ExerciseOption> optionsFor(long exerciseId, ExerciseRequest input) {
		List<ExerciseOption> out = new ArrayList<>();
		switch (input) {
			case ExerciseRequest.WordBank wb -> {
				// position của thẻ role=token CHÍNH LÀ thứ tự đúng của câu.
				for (String label : wb.tokens()) {
					out.add(option(exerciseId, out.size() + 1, OptionRole.TOKEN, null, label, null, true));
				}
				// Thẻ nhiễu xếp sau. Client trộn chung với thẻ đúng rồi mới hiển thị
				// nên người học không đoán được từ thứ tự.
				for (String label : wb.distractors()) {
					out.add(option(exerciseId, out.size() + 1, OptionRole.DISTRACTOR, null, label, null, false));
				}
			}
			case ExerciseRequest.MatchingPairs mp -> {
				int n = mp.pairs().size();
				for (int i = 0; i < n; i++) {
					String key = "p" + (i + 1);
					ExerciseRequest.Pair pair = mp.pairs().get(i);
					out.add(option(exerciseId, i + 1, OptionRole.PAIR_LEFT, key, pair.left(), null, true));
					out.add(option(exerciseId, n + i + 1, OptionRole.PAIR_RIGHT, key, pair.right(), null, true));
				}
			}
			case ExerciseRequest.PictureSelection ps -> {
				for (ExerciseRequest.PictureChoice c : ps.choices()) {
					out.add(option(exerciseId, out.size() + 1, OptionRole.CHOICE, null, c.label(), c.imageAssetId(),
							c.isCorrect()));
				}
			}
			case ExerciseRequest.FillBlank fb -> {
				for (ExerciseRequest.TextChoice c : fb.choices()) {
					out.add(option(exerciseId, out.size() + 1, OptionRole.CHOICE, null, c.label(), null, c.isCorrect()));
				}
			}
		}
		return out;
	}

	/**
	 * Chiều ngược lại: gom các hàng option về đúng hình dạng form soạn bài, để mở
	 * câu cũ lên sửa. Trả về CẢ đáp án — chỉ dùng trong khu quản trị.
	 */
	ExerciseEditorDto toEditor(Exercise e, List<ExerciseOption> options) {
		String promptText = null;
		List<String> tokens = null;
		List<String> distractors = null;
		List<EditorPair> pairs = null;
		List<EditorChoice> choices = null;

		switch (e.getType()) {
			case WORD_BANK -> {
				promptText = Objects.requireNonNullElse(e.getPromptText(), "");
				tokens = labels(byRole(options, OptionRole.TOKEN));
				distractors = labels(byRole(options, OptionRole.DISTRACTOR));
			}
			case MATCHING_PAIRS -> {
				Map<String, String> rights = byRole(options, OptionRole.PAIR_RIGHT).stream()
						.filter(o -> o.getPairKey() != null)
						.collect(Collectors.toMap(ExerciseOption::getPairKey, o -> Objects.requireNonNullElse(o.getLabel(), ""),
								(a, b) -> a));
				pairs = byRole(options, OptionRole.PAIR_LEFT).stream()
						.map(o -> new EditorPair(Objects.requireNonNullElse(o.getLabel(), ""),
								rights.getOrDefault(o.getPairKey(), "")))
						.toList();
			}
			case PICTURE_SELECTION -> {
				promptText = Objects.requireNonNullElse(e.getPromptText(), "");
				choices = byRole(options, OptionRole.CHOICE).stream()
						.map(o -> new EditorChoice(Objects.requireNonNullElse(o.getLabel(), ""),
								Objects.requireNonNullElse(o.getImageAssetId(), 0L), o.isCorrect()))
						.toList();
			}
			case FILL_BLANK -> {
				promptText = Objects.requireNonNullElse(e.getPromptText(), "");
				choices = byRole(options, OptionRole.CHOICE).stream()
						.map(o -> new EditorChoice(Objects.requireNonNullElse(o.getLabel(), ""), null, o.isCorrect()))
						.toList();
			}
		}

		return new ExerciseEditorDto(e.getId(), e.getCourseId(), e.getType(), e.getPromptTranslation(),
				e.getInstruction(), e.getExplanation(), e.getDifficulty(), e.isActive(),
				promptText, tokens, distractors, pairs, choices);
	}

	private static List<ExerciseOption> byRole(List<ExerciseOption> options, OptionRole role) {
		return options.stream()
				.filter(o -> o.getRole() == role)
				.sorted(Comparator.comparingInt(ExerciseOption::getPosition))
				.toList();
	}

	private static List<String> labels(List<ExerciseOption> options) {
		return options.stream().map(o -> Objects.requireNonNullElse(o.getLabel(), "")).toList();
	}

	private static ExerciseOption option(long exerciseId, int position, OptionRole role, String pairKey,
			String label, Long imageAssetId, boolean correct) {
		ExerciseOption o = new ExerciseOption();
		o.setExerciseId(exerciseId);
		o.setPosition(position);
		o.setRole(role);
		o.setPairKey(pairKey);
		o.setLabel(label);
		o.setImageAssetId(imageAssetId);
		o.setCorrect(correct);
		return o;
	}
}
