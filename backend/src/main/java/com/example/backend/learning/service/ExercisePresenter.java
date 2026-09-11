package com.example.backend.learning.service;

import com.example.backend.content.ContentModels.ExerciseRecord;
import com.example.backend.content.ContentModels.OptionRecord;
import com.example.backend.content.ExerciseType;
import com.example.backend.content.OptionRole;
import com.example.backend.learning.dto.ClientExercise;
import com.example.backend.learning.dto.ClientExercise.Chip;
import com.example.backend.learning.dto.ClientExercise.Choice;
import com.example.backend.shared.util.SeededRandom;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import org.springframework.stereotype.Component;

/**
 * Bỏ mọi thứ tiết lộ đáp án trước khi gửi câu hỏi xuống trình duyệt.
 *
 * Chi tiết dễ bỏ sót: với word_bank, chính vai trò token/distractor là đáp án —
 * nên hai loại thẻ phải gộp chung thành một mảng chips rồi xáo trộn. Tương tự,
 * matching_pairs phải bỏ pair_key và tách hai cột ra, mỗi cột xáo riêng.
 *
 * Xáo theo hạt giống (phiên, câu hỏi): tải lại trang giữa bài thì thứ tự thẻ vẫn
 * y như cũ, không nhảy loạn.
 */
@Component
class ExercisePresenter {

	private static final Map<ExerciseType, String> DEFAULT_INSTRUCTION = Map.of(
			ExerciseType.WORD_BANK, "Viet lai bang tieng Anh",
			ExerciseType.MATCHING_PAIRS, "Chon cap tuong ung",
			ExerciseType.PICTURE_SELECTION, "Chon dap an dung",
			ExerciseType.FILL_BLANK, "Dien tu con thieu");

	ClientExercise toClient(ExerciseRecord e, int seed) {
		String instruction = e.instruction() != null ? e.instruction() : DEFAULT_INSTRUCTION.get(e.type());
		String type = e.type().code();

		return switch (e.type()) {
			case WORD_BANK -> new ClientExercise.WordBank(e.id(), type, instruction, e.promptText(),
					e.promptTranslation(), e.audioUrl(), e.imageUrl(),
					SeededRandom.shuffle(chips(e.options(), Set.of(OptionRole.TOKEN, OptionRole.DISTRACTOR)), seed));
			case MATCHING_PAIRS -> new ClientExercise.MatchingPairs(e.id(), type, instruction, e.promptText(),
					e.promptTranslation(), e.audioUrl(), e.imageUrl(),
					SeededRandom.shuffle(chips(e.options(), Set.of(OptionRole.PAIR_LEFT)), seed),
					SeededRandom.shuffle(chips(e.options(), Set.of(OptionRole.PAIR_RIGHT)), seed ^ 0x9e3779b9));
			case PICTURE_SELECTION -> new ClientExercise.PictureSelection(e.id(), type, instruction, e.promptText(),
					e.promptTranslation(), e.audioUrl(), e.imageUrl(), SeededRandom.shuffle(choices(e.options()), seed));
			case FILL_BLANK -> new ClientExercise.FillBlank(e.id(), type, instruction, e.promptText(),
					e.promptTranslation(), e.audioUrl(), e.imageUrl(), SeededRandom.shuffle(choices(e.options()), seed),
					e.blankIndex() != null ? e.blankIndex() : 1);
		};
	}

	private static List<Chip> chips(List<OptionRecord> options, Set<OptionRole> roles) {
		return options.stream()
				.filter(o -> roles.contains(o.role()))
				.map(o -> new Chip(o.id(), Objects.requireNonNullElse(o.label(), ""), o.audioUrl()))
				.toList();
	}

	private static List<Choice> choices(List<OptionRecord> options) {
		return options.stream()
				.filter(o -> o.role() == OptionRole.CHOICE)
				.map(o -> new Choice(o.id(), Objects.requireNonNullElse(o.label(), ""), o.sublabel(), o.imageUrl(),
						o.audioUrl()))
				.toList();
	}
}
