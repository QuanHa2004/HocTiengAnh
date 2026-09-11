package com.example.backend.learning.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.backend.content.ContentModels.ExerciseRecord;
import com.example.backend.content.ContentModels.OptionRecord;
import com.example.backend.content.ExerciseType;
import com.example.backend.content.GraderType;
import com.example.backend.content.OptionRole;
import com.example.backend.learning.dto.SessionDtos.Answer;
import java.util.List;
import org.junit.jupiter.api.Test;

class AnswerGraderTest {

	private final AnswerGrader grader = new AnswerGrader();

	private static OptionRecord option(long id, int position, OptionRole role, String pairKey, String label,
			boolean correct) {
		return new OptionRecord(id, position, role, pairKey, label, null, correct, null, null);
	}

	private static ExerciseRecord exercise(ExerciseType type, GraderType grader, String correctAnswer,
			List<OptionRecord> options) {
		return new ExerciseRecord(1, type, null, null, null, correctAnswer, List.of(), grader, "giai thich", null,
				null, null, options);
	}

	private static Answer ids(Long... ids) {
		return new Answer(List.of(ids), null, null);
	}

	/* "I am a student" + thẻ nhiễu "is" */
	private final ExerciseRecord wordBank = exercise(ExerciseType.WORD_BANK, GraderType.TOKEN_ORDER, "I am a student",
			List.of(option(11, 1, OptionRole.TOKEN, null, "I", true),
					option(12, 2, OptionRole.TOKEN, null, "am", true),
					option(13, 3, OptionRole.TOKEN, null, "a", true),
					option(14, 4, OptionRole.TOKEN, null, "student", true),
					option(15, 5, OptionRole.DISTRACTOR, null, "is", false)));

	@Test
	void tokenOrderRequiresExactSequence() {
		assertThat(grader.grade(wordBank, ids(11L, 12L, 13L, 14L)).correct()).isTrue();
		assertThat(grader.grade(wordBank, ids(12L, 11L, 13L, 14L)).correct()).isFalse();
		assertThat(grader.grade(wordBank, ids(11L, 15L, 13L, 14L)).correct()).isFalse();
		assertThat(grader.grade(wordBank, ids(11L, 12L, 13L)).expected()).isEqualTo("I am a student");
	}

	private final ExerciseRecord pairs = exercise(ExerciseType.MATCHING_PAIRS, GraderType.SET_MATCH, null,
			List.of(option(21, 1, OptionRole.PAIR_LEFT, "p1", "apple", true),
					option(22, 2, OptionRole.PAIR_LEFT, "p2", "banana", true),
					option(23, 3, OptionRole.PAIR_RIGHT, "p1", "táo", true),
					option(24, 4, OptionRole.PAIR_RIGHT, "p2", "chuối", true)));

	@Test
	void setMatchAcceptsAnyOrderButEachCellOnce() {
		assertThat(grader.grade(pairs, new Answer(null, List.of(List.of(22L, 24L), List.of(21L, 23L)), null)).correct())
				.isTrue();
		assertThat(grader.grade(pairs, new Answer(null, List.of(List.of(21L, 24L), List.of(22L, 23L)), null)).correct())
				.isFalse();
		// Dùng lại cùng một ô hai lần
		assertThat(grader.grade(pairs, new Answer(null, List.of(List.of(21L, 23L), List.of(21L, 23L)), null)).correct())
				.isFalse();
		// Nối ngược cột
		assertThat(grader.grade(pairs, new Answer(null, List.of(List.of(23L, 21L), List.of(24L, 22L)), null)).correct())
				.isFalse();
		assertThat(grader.grade(pairs, new Answer(null, List.of(), null)).expected())
				.isEqualTo("apple = táo, banana = chuối");
	}

	@Test
	void choiceRequiresExactlyOneCorrectPick() {
		ExerciseRecord choice = exercise(ExerciseType.PICTURE_SELECTION, GraderType.CHOICE, "apple",
				List.of(option(31, 1, OptionRole.CHOICE, null, "apple", true),
						option(32, 2, OptionRole.CHOICE, null, "banana", false)));
		assertThat(grader.grade(choice, ids(31L)).correct()).isTrue();
		assertThat(grader.grade(choice, ids(32L)).correct()).isFalse();
		assertThat(grader.grade(choice, ids(31L, 32L)).correct()).isFalse();
		assertThat(grader.grade(choice, ids(32L)).expected()).isEqualTo("apple");
	}

	@Test
	void normalizedTextIgnoresCaseAndPunctuationButNotContractions() {
		ExerciseRecord text = new ExerciseRecord(1, ExerciseType.WORD_BANK, null, null, null, "I am a student",
				List.of("I'm a student"), GraderType.NORMALIZED, null, null, null, null, List.of());
		assertThat(grader.grade(text, new Answer(null, null, "  i AM a   student. ")).correct()).isTrue();
		assertThat(grader.grade(text, new Answer(null, null, "im a student")).correct()).isTrue();
		assertThat(grader.grade(text, new Answer(null, null, "I is a student")).correct()).isFalse();
	}
}
