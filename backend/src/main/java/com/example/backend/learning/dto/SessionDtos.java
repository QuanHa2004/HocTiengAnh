package com.example.backend.learning.dto;

import com.example.backend.learning.dto.StatsDtos.HeartsState;
import com.example.backend.learning.entity.LearningEnums.SessionMode;
import com.example.backend.learning.entity.LearningEnums.SessionState;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

/** Mở phiên, trả lời, chốt bài. */
public final class SessionDtos {

	private SessionDtos() {
	}

	/**
	 * @param idempotencyKey UUID do client sinh khi bắt đầu bài. Gửi lại cùng key
	 *                       (mạng chập chờn, bấm hai lần) thì nhận lại đúng phiên cũ.
	 */
	public record StartLessonRequest(@NotNull(message = "idempotencyKey phai la UUID") UUID idempotencyKey) {
	}

	public record StartPracticeRequest(
			@NotNull(message = "idempotencyKey phai la UUID") UUID idempotencyKey,
			@Positive Integer courseId,
			@Min(3) @Max(20) Integer exerciseCount) {
	}

	public record SessionSummary(long id, SessionMode mode, SessionState state, Integer lessonId,
			int totalExercises, int correctCount, int wrongCount, String startedAt) {
	}

	/**
	 * @param answeredExerciseIds câu đã làm đúng — client dùng để nhảy tiếp khi
	 *                            khôi phục bài đang dở
	 */
	public record SessionPayload(
			SessionSummary session,
			List<ClientExercise> exercises,
			List<Long> answeredExerciseIds,
			@JsonInclude(JsonInclude.Include.NON_NULL) HeartsState hearts,
			@JsonInclude(JsonInclude.Include.NON_NULL) Boolean resumed) {

		public static SessionPayload empty() {
			return new SessionPayload(null, List.of(), List.of(), null, null);
		}

		public SessionPayload with(HeartsState hearts, Boolean resumed) {
			return new SessionPayload(session, exercises, answeredExerciseIds, hearts, resumed);
		}
	}

	/**
	 * @param optionIds picture_selection, fill_blank: 1 id; word_bank: dãy id theo thứ tự người học xếp
	 * @param pairs     matching_pairs: các cặp [idTrái, idPhải]
	 * @param text      dạng gõ tự do (chưa dùng ở bản tối giản)
	 */
	public record Answer(
			@Size(max = 32) List<@NotNull @Positive Long> optionIds,
			@Size(max = 16) List<@NotNull @Size(min = 2, max = 2) List<@NotNull @Positive Long>> pairs,
			@Size(max = 500) String text) {

		@JsonIgnore
		@AssertTrue(message = "Phai gui optionIds, pairs hoac text")
		public boolean isAnyPresent() {
			return optionIds != null || pairs != null || text != null;
		}
	}

	public record AnswerRequest(
			@NotNull @Positive Long exerciseId,
			@NotNull @Valid Answer answer,
			@Min(0) @Max(600_000) Integer timeMs) {
	}

	public record Progress(long correct, int total) {
	}

	/**
	 * @param expected    đáp án đúng — CHỈ có khi trả lời sai
	 * @param explanation giải thích ngữ pháp — CHỈ có khi trả lời sai
	 */
	public record AnswerResponse(boolean correct, String expected, String explanation, int combo, Progress progress,
			HeartsState hearts, SessionState sessionState, boolean finished) {
	}

	public record CompleteResponse(
			int xpEarned,
			int streak,
			boolean streakIncreased,
			boolean newRecordStreak,
			int level,
			boolean levelUp,
			int totalXp,
			boolean unitCompleted,
			int accuracy,
			boolean perfect,
			int maxCombo,
			HeartsState hearts) {
	}

	public record AbandonResponse(long sessionId, SessionState state) {
	}
}
