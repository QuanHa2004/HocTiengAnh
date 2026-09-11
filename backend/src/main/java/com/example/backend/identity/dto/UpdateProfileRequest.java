package com.example.backend.identity.dto;

import com.example.backend.shared.util.Texts;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import org.hibernate.validator.constraints.URL;

/** PATCH /api/me — mọi trường đều tuỳ chọn; xem {@link com.example.backend.shared.web.Patch}. */
public record UpdateProfileRequest(
		@Size(min = 1, max = 64) String displayName,
		@URL @Size(max = 512) String avatarUrl,
		String timezone,
		@Positive Integer currentCourseId) {

	public UpdateProfileRequest {
		displayName = Texts.trim(displayName);
	}
}
