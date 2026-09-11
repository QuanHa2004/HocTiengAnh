package com.example.backend.shared.exception;

import java.util.List;
import java.util.Map;
import lombok.Getter;
import org.springframework.http.HttpStatus;

/**
 * Lỗi nghiệp vụ có chủ đích — luôn được đổi thành JSON
 * {@code { error: { code, message, details } }} với đúng mã HTTP.
 * Mọi lỗi khác (SQL, NullPointer...) chỉ lộ ra ngoài dưới dạng INTERNAL_ERROR.
 */
@Getter
public class ApiException extends RuntimeException {

	private final HttpStatus status;
	private final ErrorCode code;
	private final transient Object details;

	public ApiException(HttpStatus status, ErrorCode code, String message) {
		this(status, code, message, null);
	}

	public ApiException(HttpStatus status, ErrorCode code, String message, Object details) {
		super(message);
		this.status = status;
		this.code = code;
		this.details = details;
	}

	public static ApiException badRequest(String message) {
		return new ApiException(HttpStatus.BAD_REQUEST, ErrorCode.BAD_REQUEST, message);
	}

	public static ApiException unauthorized() {
		return unauthorized("Ban can dang nhap");
	}

	public static ApiException unauthorized(String message) {
		return new ApiException(HttpStatus.UNAUTHORIZED, ErrorCode.UNAUTHORIZED, message);
	}

	public static ApiException forbidden(String message) {
		return new ApiException(HttpStatus.FORBIDDEN, ErrorCode.FORBIDDEN, message);
	}

	public static ApiException notFound(String message) {
		return new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, message);
	}

	public static ApiException conflict(String message) {
		return new ApiException(HttpStatus.CONFLICT, ErrorCode.CONFLICT, message);
	}

	public static ApiException validation(List<ValidationIssue> issues) {
		return new ApiException(HttpStatus.UNPROCESSABLE_CONTENT, ErrorCode.VALIDATION_ERROR,
				"Du lieu gui len khong hop le", Map.of("issues", issues));
	}

	public static ApiException validation(String path, String message) {
		return validation(List.of(new ValidationIssue(path, message)));
	}
}
