package com.example.backend.identity.dto;

import com.example.backend.identity.UserRole;

public record UserDto(
		String publicId,
		String email,
		String username,
		String displayName,
		String avatarUrl,
		String timezone,
		String locale,
		UserRole role,
		Integer currentCourseId) {
}
