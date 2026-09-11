package com.example.backend.identity.dto;

import com.example.backend.identity.entity.Theme;
import jakarta.validation.constraints.Pattern;

public record UpdateSettingsRequest(
		Boolean soundEffects,
		Boolean hapticFeedback,
		Boolean animations,
		Theme theme,
		Boolean reminderEnabled,
		@Pattern(regexp = "^\\d{2}:\\d{2}(:\\d{2})?$", message = "Dinh dang HH:MM") String reminderTime) {
}
