package com.example.backend.identity.entity;

import com.example.backend.shared.persistence.AssignedIdEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Cấu hình cá nhân — đọc một lần lúc vào app, không nằm trong luồng học. */
@Entity
@Table(name = "user_settings")
@Getter
@Setter
@NoArgsConstructor
public class UserSettings extends AssignedIdEntity<Long> {

	@Id
	@Column(name = "user_id")
	private Long userId;

	@Column(name = "sound_effects", nullable = false)
	private boolean soundEffects = true;

	@Column(name = "haptic_feedback", nullable = false)
	private boolean hapticFeedback = true;

	@Column(nullable = false)
	private boolean animations = true;

	@Column(nullable = false)
	private Theme theme = Theme.SYSTEM;

	@Column(name = "reminder_enabled", nullable = false)
	private boolean reminderEnabled = true;

	@Column(name = "reminder_time", nullable = false)
	private LocalTime reminderTime = LocalTime.of(20, 0);

	@Column(name = "updated_at", insertable = false, updatable = false)
	private Instant updatedAt;

	public UserSettings(Long userId) {
		this.userId = userId;
	}

	@Override
	public Long getId() {
		return userId;
	}
}
