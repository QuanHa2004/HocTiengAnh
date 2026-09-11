package com.example.backend.learning.entity;

import com.example.backend.learning.entity.LearningEnums.SessionMode;
import com.example.backend.learning.entity.LearningEnums.SessionState;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Phiên làm bài — một lần bấm vào node và làm tới khi xong / bỏ dở / hết tim.
 *
 * idempotency_key (UNIQUE) là UUID do client sinh: mạng chập chờn hay bấm hai lần
 * đều không tạo hai phiên.
 */
@Entity
@Table(name = "lesson_sessions")
@Getter
@Setter
@NoArgsConstructor
public class LessonSession {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "user_id", nullable = false)
	private Long userId;

	@Column(name = "course_id", nullable = false)
	private Integer courseId;

	/** null với bài luyện tập (không thuộc node nào). */
	@Column(name = "lesson_id")
	private Integer lessonId;

	@Column(nullable = false)
	private SessionMode mode = SessionMode.LESSON;

	@Column(nullable = false)
	private SessionState state = SessionState.ACTIVE;

	@Column(name = "total_exercises")
	private int totalExercises;

	@Column(name = "correct_count")
	private int correctCount;

	@Column(name = "wrong_count")
	private int wrongCount;

	/** Chuỗi đúng liên tiếp dài nhất. */
	@Column(name = "max_combo")
	private int maxCombo;

	@Column(name = "hearts_before")
	private int heartsBefore;

	@Column(name = "hearts_lost")
	private int heartsLost;

	@Column(name = "hearts_restored")
	private int heartsRestored;

	@Column(name = "xp_earned")
	private int xpEarned;

	@Column(name = "duration_ms")
	private long durationMs;

	@Column(name = "idempotency_key", nullable = false, length = 36)
	private String idempotencyKey;

	@Column(name = "started_at", nullable = false)
	private Instant startedAt;

	@Column(name = "completed_at")
	private Instant completedAt;

	public boolean isActive() {
		return state == SessionState.ACTIVE;
	}
}
