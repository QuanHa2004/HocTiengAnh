package com.example.backend.learning.dto;

import java.util.List;

/**
 * Câu hỏi ở dạng AN TOÀN để gửi xuống trình duyệt: không bao giờ chứa
 * is_correct / correct_answer / pair_key / role. Client chỉ nhận id của các lựa
 * chọn; server tra ngược id đó khi chấm.
 */
public sealed interface ClientExercise {

	long id();

	String type();

	record Chip(long id, String label, String audioUrl) {
	}

	record Choice(long id, String label, String sublabel, String imageUrl, String audioUrl) {
	}

	record WordBank(long id, String type, String instruction, String promptText, String promptTranslation,
			String audioUrl, String imageUrl, List<Chip> chips) implements ClientExercise {
	}

	record MatchingPairs(long id, String type, String instruction, String promptText, String promptTranslation,
			String audioUrl, String imageUrl, List<Chip> left, List<Chip> right) implements ClientExercise {
	}

	record PictureSelection(long id, String type, String instruction, String promptText, String promptTranslation,
			String audioUrl, String imageUrl, List<Choice> choices) implements ClientExercise {
	}

	record FillBlank(long id, String type, String instruction, String promptText, String promptTranslation,
			String audioUrl, String imageUrl, List<Choice> choices, int blankIndex) implements ClientExercise {
	}
}
