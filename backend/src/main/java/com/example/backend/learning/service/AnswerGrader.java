package com.example.backend.learning.service;

import com.example.backend.content.ContentModels.ExerciseRecord;
import com.example.backend.content.ContentModels.OptionRecord;
import com.example.backend.content.OptionRole;
import com.example.backend.learning.dto.SessionDtos.Answer;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/**
 * Chấm một câu trả lời. LUÔN chạy ở server: client không hề biết đáp án, nó chỉ
 * gửi lên id của các lựa chọn đã bấm.
 *
 * Thuật toán chọn theo cột grader, không theo dạng bài — một dạng bài mới có thể
 * dùng lại thuật toán cũ mà không sửa lớp này.
 */
@Component
class AnswerGrader {

	/** @param expected đáp án đúng dạng chuỗi, để hiện ở khung phản hồi đỏ khi sai */
	record GradeResult(boolean correct, String expected) {
	}

	GradeResult grade(ExerciseRecord exercise, Answer answer) {
		return switch (exercise.grader()) {
			case CHOICE -> gradeChoice(exercise.options(), answer);
			case TOKEN_ORDER -> gradeTokenOrder(exercise.correctAnswer(), exercise.options(), answer);
			case SET_MATCH -> gradeSetMatch(exercise.options(), answer);
			case NORMALIZED -> gradeText(exercise, answer, true);
			case EXACT -> gradeText(exercise, answer, false);
		};
	}

	/** Chọn ảnh đúng, điền từ vào chỗ trống: đúng MỘT id và là option đúng. */
	private static GradeResult gradeChoice(List<OptionRecord> options, Answer answer) {
		OptionRecord correct = options.stream()
				.filter(o -> o.role() == OptionRole.CHOICE && o.correct())
				.findFirst().orElse(null);
		String expected = correct == null || correct.label() == null ? "" : correct.label();

		List<Long> picked = Objects.requireNonNullElse(answer.optionIds(), List.of());
		if (picked.size() != 1) {
			return new GradeResult(false, expected);
		}
		return new GradeResult(correct != null && picked.getFirst() == correct.id(), expected);
	}

	/** Xếp câu: dãy thẻ người học xếp phải trùng khớp cả phần tử LẪN thứ tự. */
	private static GradeResult gradeTokenOrder(String correctAnswer, List<OptionRecord> options, Answer answer) {
		List<OptionRecord> tokens = options.stream()
				.filter(o -> o.role() == OptionRole.TOKEN)
				.sorted(Comparator.comparingInt(OptionRecord::position))
				.toList();
		String expected = correctAnswer != null ? correctAnswer
				: tokens.stream().map(t -> Objects.requireNonNullElse(t.label(), "")).collect(Collectors.joining(" "));

		List<Long> picked = Objects.requireNonNullElse(answer.optionIds(), List.of());
		if (picked.size() != tokens.size()) {
			return new GradeResult(false, expected);
		}
		for (int i = 0; i < tokens.size(); i++) {
			if (tokens.get(i).id() != picked.get(i)) {
				return new GradeResult(false, expected);
			}
		}
		return new GradeResult(true, expected);
	}

	/** Nối cặp: mỗi ô chỉ dùng một lần, nối sai cột cũng là sai, hai vế phải cùng pair_key. */
	private static GradeResult gradeSetMatch(List<OptionRecord> options, Answer answer) {
		List<OptionRecord> lefts = options.stream().filter(o -> o.role() == OptionRole.PAIR_LEFT).toList();
		List<OptionRecord> rights = options.stream().filter(o -> o.role() == OptionRole.PAIR_RIGHT).toList();

		Map<String, String> rightLabelByKey = new HashMap<>();
		for (OptionRecord r : rights) {
			rightLabelByKey.putIfAbsent(r.pairKey(), r.label());
		}
		List<String> parts = new ArrayList<>();
		for (OptionRecord l : lefts) {
			parts.add(l.label() + " = " + Objects.requireNonNullElse(rightLabelByKey.get(l.pairKey()), "?"));
		}
		String expected = String.join(", ", parts);

		List<List<Long>> pairs = Objects.requireNonNullElse(answer.pairs(), List.of());
		if (pairs.size() != lefts.size()) {
			return new GradeResult(false, expected);
		}

		Map<Long, OptionRecord> leftById = lefts.stream().collect(Collectors.toMap(OptionRecord::id, o -> o));
		Map<Long, OptionRecord> rightById = rights.stream().collect(Collectors.toMap(OptionRecord::id, o -> o));
		Set<Long> usedLeft = new HashSet<>();
		Set<Long> usedRight = new HashSet<>();

		for (List<Long> pair : pairs) {
			OptionRecord left = leftById.get(pair.get(0));
			OptionRecord right = rightById.get(pair.get(1));
			if (left == null || right == null) {
				return new GradeResult(false, expected);
			}
			if (!usedLeft.add(left.id()) || !usedRight.add(right.id())) {
				return new GradeResult(false, expected);
			}
			if (left.pairKey() == null || !left.pairKey().equals(right.pairKey())) {
				return new GradeResult(false, expected);
			}
		}
		return new GradeResult(true, expected);
	}

	/** Gõ tự do (dành cho dạng nghe chép sau này). */
	private static GradeResult gradeText(ExerciseRecord exercise, Answer answer, boolean normalized) {
		String expected = Objects.requireNonNullElse(exercise.correctAnswer(), "");
		List<String> accepted = new ArrayList<>();
		accepted.add(expected);
		accepted.addAll(exercise.answerAlternatives());

		String target = normalized ? normalize(Objects.requireNonNullElse(answer.text(), ""))
				: Objects.requireNonNullElse(answer.text(), "").trim();
		boolean correct = accepted.stream()
				.map(a -> normalized ? normalize(a) : a.trim())
				.anyMatch(target::equals);
		return new GradeResult(correct, expected);
	}

	/**
	 * Bỏ hoa/thường, dấu câu, khoảng trắng thừa. Cố ý KHÔNG tự bung dạng viết tắt
	 * ("I'm" -> "I am"): làm vậy dễ chấp nhận nhầm những câu sai ngữ pháp; biến thể
	 * nào được chấp nhận thì phải nằm trong answer_alternatives.
	 */
	static String normalize(String input) {
		return Normalizer.normalize(input, Normalizer.Form.NFKC)
				.toLowerCase(Locale.ROOT)
				.replaceAll("[.,!?;:\"'`‘’“”()\\[\\]{}]", "")
				.replaceAll("\\s+", " ")
				.trim();
	}
}
