package com.example.backend.learning.entity;

import com.example.backend.shared.persistence.AssignedIdEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Chỉ số gamification (1-1 với users) — hàng "nóng" nhất hệ thống, được ghi sau
 * gần như mọi câu trả lời. Tách khỏi bảng users để mỗi lần trừ tim không phải ghi
 * lại cả hàng chứa email và mật khẩu.
 */
@Entity
@Table(name = "user_stats")
@Getter
@Setter
@NoArgsConstructor
public class UserStats extends AssignedIdEntity<Long> {

	@Id
	@Column(name = "user_id")
	private Long userId;

	private int hearts = 5;

	@Column(name = "max_hearts")
	private int maxHearts = 5;

	/** Mốc để tính số tim đã hồi — xem HeartService. */
	@Column(name = "hearts_updated_at", nullable = false)
	private Instant heartsUpdatedAt;

	@Column(name = "total_xp")
	private int totalXp;

	/** Bộ đếm cho vòng tròn mục tiêu ngày; chỉ đúng khi last_activity_date là hôm nay. */
	@Column(name = "today_xp")
	private int todayXp;

	private int level = 1;

	@Column(name = "daily_xp_goal")
	private int dailyXpGoal = 30;

	@Column(name = "current_streak")
	private int currentStreak;

	@Column(name = "longest_streak")
	private int longestStreak;

	/** Ngày theo MÚI GIỜ CỦA NGƯỜI HỌC, không phải UTC. */
	@Column(name = "last_activity_date")
	private LocalDate lastActivityDate;

	@Column(name = "streak_start_date")
	private LocalDate streakStartDate;

	@Column(name = "total_lessons")
	private int totalLessons;

	@Column(name = "total_exercises")
	private int totalExercises;

	@Column(name = "total_correct")
	private int totalCorrect;

	@Column(name = "total_time_seconds")
	private int totalTimeSeconds;

	@Column(name = "perfect_lessons")
	private int perfectLessons;

	@Column(name = "updated_at", insertable = false, updatable = false)
	private Instant updatedAt;

	public UserStats(long userId, Instant now, int dailyXpGoal) {
		this.userId = userId;
		this.heartsUpdatedAt = now;
		this.dailyXpGoal = dailyXpGoal;
	}

	@Override
	public Long getId() {
		return userId;
	}
}
