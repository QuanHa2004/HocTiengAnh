package com.example.backend.content.service;

import com.example.backend.content.dto.ExerciseRequest;
import com.example.backend.media.MediaApi;
import com.example.backend.shared.exception.ApiException;
import com.example.backend.shared.exception.ValidationIssue;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * Kiểm tra chéo — những ràng buộc không diễn đạt được bằng annotation trên từng
 * trường. Thà chặn ở đây còn hơn để một câu không thể trả lời đúng lọt vào bài học.
 */
@Component
@RequiredArgsConstructor
class ExerciseInputValidator {

	private final MediaApi media;

	void validate(ExerciseRequest input) {
		List<ValidationIssue> issues = new ArrayList<>();

		switch (input) {
			case ExerciseRequest.WordBank wb -> {
				// Thẻ từ so sánh CÓ phân biệt hoa/thường: "The" và "the" người học nhìn
				// thấy khác nhau, và câu "The shop is on the left" cần đúng hai thẻ đó.
				// Cái cần chặn là hai thẻ giống hệt — bấm đúng mà vẫn bị chấm sai.
				List<String> all = new ArrayList<>(wb.tokens());
				all.addAll(wb.distractors());
				if (new HashSet<>(all).size() != all.size()) {
					issues.add(new ValidationIssue("tokens", "Hai thẻ từ không được giống hệt nhau (kể cả thẻ nhiễu)"));
				}
			}
			case ExerciseRequest.MatchingPairs mp -> {
				if (hasDuplicatesIgnoreCase(mp.pairs().stream().map(ExerciseRequest.Pair::left).toList())) {
					issues.add(new ValidationIssue("pairs", "Cột trái bị trùng"));
				}
				if (hasDuplicatesIgnoreCase(mp.pairs().stream().map(ExerciseRequest.Pair::right).toList())) {
					issues.add(new ValidationIssue("pairs", "Cột phải bị trùng"));
				}
			}
			case ExerciseRequest.PictureSelection ps -> {
				checkChoices(ps.choices().stream().filter(c -> c.isCorrect()).count(),
						ps.choices().stream().map(ExerciseRequest.PictureChoice::label).toList(), issues);
				Set<Long> wanted = new HashSet<>(ps.choices().stream().map(ExerciseRequest.PictureChoice::imageAssetId).toList());
				if (!media.existingImageIds(wanted).containsAll(wanted)) {
					issues.add(new ValidationIssue("choices", "Có lựa chọn dùng ảnh không tồn tại"));
				}
			}
			case ExerciseRequest.FillBlank fb -> {
				if (!fb.promptText().contains("___")) {
					issues.add(new ValidationIssue("promptText", "Câu phải chứa \"___\" đánh dấu chỗ trống"));
				}
				checkChoices(fb.choices().stream().filter(c -> c.isCorrect()).count(),
						fb.choices().stream().map(ExerciseRequest.TextChoice::label).toList(), issues);
			}
		}

		if (!issues.isEmpty()) {
			throw ApiException.validation(issues);
		}
	}

	private static void checkChoices(long correct, List<String> labels, List<ValidationIssue> issues) {
		if (correct != 1) {
			issues.add(new ValidationIssue("choices", "Phải có đúng 1 đáp án đúng"));
		}
		if (hasDuplicatesIgnoreCase(labels)) {
			issues.add(new ValidationIssue("choices", "Các lựa chọn bị trùng"));
		}
	}

	/** Với lựa chọn thì "Is" và "is" chỉ gây rối — so không phân biệt hoa/thường. */
	private static boolean hasDuplicatesIgnoreCase(List<String> values) {
		return values.stream().map(v -> v.toLowerCase(Locale.ROOT)).distinct().count() != values.size();
	}
}
