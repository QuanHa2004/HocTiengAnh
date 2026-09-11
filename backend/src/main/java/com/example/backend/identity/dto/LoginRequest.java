package com.example.backend.identity.dto;

import com.example.backend.shared.util.Texts;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** {@code identifier} là email hoặc tên đăng nhập. */
public record LoginRequest(
		@NotNull @Size(min = 3, max = 255) String identifier,
		@NotNull @Size(min = 1, max = 128) String password) {

	public LoginRequest {
		identifier = Texts.trim(identifier);
	}
}
