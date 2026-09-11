package com.example.backend.identity.mapper;

import com.example.backend.identity.dto.SettingsDto;
import com.example.backend.identity.entity.UserSettings;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import org.mapstruct.Mapper;

@Mapper
public interface SettingsMapper {

	DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH:mm:ss");

	SettingsDto toDto(UserSettings settings);

	/** LocalTime.toString() bỏ giây khi bằng 0 ("20:00"); client vẫn nhận đủ "20:00:00" như trước. */
	default String formatTime(LocalTime time) {
		return time == null ? null : time.format(TIME);
	}
}
