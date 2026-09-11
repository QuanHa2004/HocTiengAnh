package com.example.backend.learning.entity;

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
 * Tiến độ theo phần — PHI CHUẨN HOÁ có chủ đích. Hoàn toàn suy được từ tiến độ
 * theo bài, nhưng header phần trên cây cần "3/5 bài" ngay khi cuộn tới; COUNT lại
 * mỗi lần là lãng phí, nên bộ đếm được giữ ở đây và cập nhật trong cùng transaction
 * chốt bài.
 */
@Entity
@Table(name = "user_unit_progress")
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class UserUnitProgress extends AssignedIdEntity<UserUnitProgress.Id> {

	@Embeddable
	@Getter
	@EqualsAndHashCode
	@NoArgsConstructor(access = AccessLevel.PROTECTED)
	@AllArgsConstructor
	public static class Id implements Serializable {

		@Column(name = "user_id")
		private Long userId;

		@Column(name = "unit_id")
		private Integer unitId;
	}

	@EmbeddedId
	private Id id;

	@Column(name = "lessons_completed")
	private int lessonsCompleted;

	@Column(name = "is_completed")
	private boolean completed;

	@Column(name = "completed_at")
	private Instant completedAt;

	public UserUnitProgress(long userId, int unitId) {
		this.id = new Id(userId, unitId);
	}
}
