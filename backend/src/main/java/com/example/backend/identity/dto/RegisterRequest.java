package com.example.backend.identity.dto;

import com.example.backend.shared.util.Texts;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
		@NotBlank(message = "Email khong hop le") @Email(message = "Email khong hop le") String email,
		@NotNull @Size(min = 8, max = 128, message = "Mat khau tu 8 den 128 ky tu") String password,
		@NotNull
		@Size(min = 3, max = 32, message = "Ten dang nhap tu 3 den 32 ky tu")
		@Pattern(regexp = "^[a-zA-Z0-9_.]+$", message = "Chi dung chu, so, dau gach duoi va dau cham")
		String username,
		@Size(min = 1, max = 64) String displayName,
		String timezone,
		@Positive Integer courseId) {

	public RegisterRequest {
		email = Texts.trim(email);
		username = Texts.trim(username);
		displayName = Texts.trimToNull(displayName);
	}
}
