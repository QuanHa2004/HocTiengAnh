package com.example.backend.identity.dto;

import com.example.backend.identity.entity.Theme;

public record SettingsDto(
		boolean soundEffects,
		boolean hapticFeedback,
		boolean animations,
		Theme theme,
		boolean reminderEnabled,
		String reminderTime) {
}
