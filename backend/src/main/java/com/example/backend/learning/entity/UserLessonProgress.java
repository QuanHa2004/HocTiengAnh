package com.example.backend.learning.entity;

import com.example.backend.learning.entity.LearningEnums.ProgressStatus;
import com.example.backend.shared.persistence.AssignedIdEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.io.Serializable;
import java.time.Instant;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Tiến độ theo bài — hàng THƯA: chỉ có hàng khi người học thực sự làm xong bài.
 * Không sinh sẵn hàng "locked" cho mọi (user, bài): 57 bài x 10.000 người học là
 * 570.000 hàng vô nghĩa. Trạng thái locked/active được suy ra khi dựng cây.
 */
@Entity
@Table(name = "user_lesson_progress")
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class UserLessonProgress extends AssignedIdEntity<UserLessonProgress.Id> {

	@Embeddable
	@Getter
	@EqualsAndHashCode
	@NoArgsConstructor(access = AccessLevel.PROTECTED)
	@AllArgsConstructor
	public static class Id implements Serializable {

		@Column(name = "user_id")
		private Long userId;

		@Column(name = "lesson_id")
		private Integer lessonId;
	}

	@EmbeddedId
	private Id id;

	private ProgressStatus status = ProgressStatus.IN_PROGRESS;

	/** 0..100 (%). */
	@Column(name = "best_accuracy")
	private int bestAccuracy;

	@Column(name = "times_completed")
	private int timesCompleted;

	/** Số lần hoàn thành không mất tim nào. */
	@Column(name = "perfect_count")
	private int perfectCount;

	@Column(name = "first_completed_at")
	private Instant firstCompletedAt;

	@Column(name = "last_completed_at")
	private Instant lastCompletedAt;

	@Column(name = "updated_at", insertable = false, updatable = false)
	private Instant updatedAt;

	public UserLessonProgress(long userId, int lessonId) {
		this.id = new Id(userId, lessonId);
	}

	public boolean isCompleted() {
		return status == ProgressStatus.COMPLETED;
	}
}
