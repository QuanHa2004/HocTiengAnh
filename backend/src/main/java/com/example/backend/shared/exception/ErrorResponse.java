package com.example.backend.shared.exception;

import com.fasterxml.jackson.annotation.JsonInclude;

/** Hình dạng lỗi duy nhất của API: {@code { "error": { code, message, details? } }}. */
public record ErrorResponse(Body error) {

	@JsonInclude(JsonInclude.Include.NON_NULL)
	public record Body(ErrorCode code, String message, Object details) {
	}

	public static ErrorResponse of(ErrorCode code, String message, Object details) {
		return new ErrorResponse(new Body(code, message, details));
	}

	public static ErrorResponse of(ApiException exception) {
		return of(exception.getCode(), exception.getMessage(), exception.getDetails());
	}
}
