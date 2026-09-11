package com.example.backend.learning.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.util.List;

/** Tim, XP, streak, lịch sử — mọi thứ header và trang Hồ sơ cần. */
public final class StatsDtos {

	private StatsDtos() {
	}

	/**
	 * @param secondsToNextHeart giây còn lại tới khi hồi thêm 1 tim; null khi đã đầy
	 * @param nextHeartAt        mốc hồi tim kế tiếp (ISO-8601); null khi đã đầy
	 */
	public record HeartsState(int hearts, int maxHearts, Long secondsToNextHeart, String nextHeartAt) {
	}

	public record HeaderStats(HeaderUser user, HeaderCourse course, HeartsState hearts, XpState xp,
			StreakState streak) {
	}

	public record HeaderUser(String username, String displayName, String avatarUrl, String timezone) {
	}

	public record HeaderCourse(int id, String title, String flag) {
	}

	public record XpState(int total, int level, int today, int dailyGoal, boolean goalMet) {
	}

	public record StreakState(int current, int longest, String lastActivityDate, boolean activeToday) {
	}

	public record Totals(int totalLessons, int totalExercises, int totalCorrect, int totalTimeSeconds,
			int perfectLessons, int longestStreak) {
	}

	public record SummaryResponse(Totals totals) {
	}

	public record HistoryItem(
			long id,
			String mode,
			String state,
			String title,
			String unitTitle,
			int totalExercises,
			int correctCount,
			int wrongCount,
			int xpEarned,
			long durationSeconds,
			String startedAt,
			String completedAt) {
	}

	public record HistoryResponse(List<HistoryItem> sessions) {
	}

	public record GoalRequest(@NotNull @Min(10) @Max(200) Integer dailyXpGoal) {
	}

	public record GoalResponse(int dailyXpGoal) {
	}
}
