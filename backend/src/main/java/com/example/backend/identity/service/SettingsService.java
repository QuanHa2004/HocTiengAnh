package com.example.backend.identity.service;

import com.example.backend.identity.dto.SettingsDto;
import com.example.backend.identity.dto.UpdateSettingsRequest;
import com.example.backend.identity.entity.UserSettings;
import com.example.backend.identity.mapper.SettingsMapper;
import com.example.backend.identity.repository.UserSettingsRepository;
import com.example.backend.shared.exception.ApiException;
import com.example.backend.shared.web.Patch;
import java.time.LocalTime;
import java.time.format.DateTimeParseException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class SettingsService {

	private final UserSettingsRepository settings;
	private final SettingsMapper mapper;

	/** Hàng settings luôn được tạo lúc đăng ký; thiếu (dữ liệu cũ) thì trả mặc định. */
	@Transactional(readOnly = true)
	public SettingsDto get(long userId) {
		return mapper.toDto(settings.findById(userId).orElseGet(() -> new UserSettings(userId)));
	}

	@Transactional
	public SettingsDto update(long userId, Patch<UpdateSettingsRequest> patch) {
		patch.rejectNulls("soundEffects", "hapticFeedback", "animations", "theme", "reminderEnabled", "reminderTime");
		UpdateSettingsRequest input = patch.value();

		UserSettings row = settings.findById(userId).orElseGet(() -> new UserSettings(userId));
		if (patch.has("soundEffects")) {
			row.setSoundEffects(input.soundEffects());
		}
		if (patch.has("hapticFeedback")) {
			row.setHapticFeedback(input.hapticFeedback());
		}
		if (patch.has("animations")) {
			row.setAnimations(input.animations());
		}
		if (patch.has("theme")) {
			row.setTheme(input.theme());
		}
		if (patch.has("reminderEnabled")) {
			row.setReminderEnabled(input.reminderEnabled());
		}
		if (patch.has("reminderTime")) {
			row.setReminderTime(parseTime(input.reminderTime()));
		}
		settings.save(row);
		return mapper.toDto(row);
	}

	private static LocalTime parseTime(String value) {
		try {
			return LocalTime.parse(value.length() == 5 ? value + ":00" : value);
		} catch (DateTimeParseException exception) {
			throw ApiException.validation("reminderTime", "Dinh dang HH:MM");
		}
	}
}
