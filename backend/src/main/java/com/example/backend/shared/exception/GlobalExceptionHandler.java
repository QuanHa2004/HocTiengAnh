package com.example.backend.shared.exception;

import jakarta.validation.ConstraintViolationException;
import java.util.List;
import java.util.stream.Collectors;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartException;
import org.springframework.web.servlet.resource.NoResourceFoundException;
import tools.jackson.core.JacksonException;
import tools.jackson.core.exc.StreamReadException;

/**
 * Đổi mọi lỗi thành JSON đúng chuẩn, và không bao giờ để chi tiết hệ thống (câu
 * SQL, tên bảng, stack trace) lọt ra ngoài.
 */
@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

	@ExceptionHandler(ApiException.class)
	ResponseEntity<ErrorResponse> handleApi(ApiException exception) {
		return ResponseEntity.status(exception.getStatus()).body(ErrorResponse.of(exception));
	}

	/** Lỗi @Valid trên @RequestBody. */
	@ExceptionHandler(MethodArgumentNotValidException.class)
	ResponseEntity<ErrorResponse> handleInvalidBody(MethodArgumentNotValidException exception) {
		List<ValidationIssue> issues = exception.getBindingResult().getAllErrors().stream()
				.map(error -> new ValidationIssue(
						error instanceof FieldError field ? ValidationIssue.normalizePath(field.getField()) : "",
						error.getDefaultMessage()))
				.toList();
		return handleApi(ApiException.validation(issues));
	}

	@ExceptionHandler(ConstraintViolationException.class)
	ResponseEntity<ErrorResponse> handleConstraint(ConstraintViolationException exception) {
		List<ValidationIssue> issues = exception.getConstraintViolations().stream()
				.map(v -> new ValidationIssue(ValidationIssue.normalizePath(v.getPropertyPath().toString()), v.getMessage()))
				.toList();
		return handleApi(ApiException.validation(issues));
	}

	/**
	 * Body không đọc được. Hai trường hợp khác nhau:
	 * JSON hỏng cú pháp -> 400; JSON đúng cú pháp nhưng sai kiểu (chuỗi thay vì số,
	 * dạng bài không tồn tại) -> 422 kèm đường dẫn tới trường sai.
	 */
	@ExceptionHandler(HttpMessageNotReadableException.class)
	ResponseEntity<ErrorResponse> handleUnreadable(HttpMessageNotReadableException exception) {
		if (exception.getCause() instanceof JacksonException jackson) {
			return handleJackson(jackson);
		}
		return handleApi(ApiException.badRequest("Body phai la JSON hop le"));
	}

	@ExceptionHandler(JacksonException.class)
	ResponseEntity<ErrorResponse> handleJackson(JacksonException exception) {
		if (exception instanceof StreamReadException) {
			return handleApi(ApiException.badRequest("Body phai la JSON hop le"));
		}
		String path = exception.getPath().stream()
				.map(ref -> ref.getPropertyName() != null ? ref.getPropertyName() : String.valueOf(ref.getIndex()))
				.collect(Collectors.joining("."));
		return handleApi(ApiException.validation(path, "Gia tri khong dung kieu du lieu"));
	}

	@ExceptionHandler(MethodArgumentTypeMismatchException.class)
	ResponseEntity<ErrorResponse> handleTypeMismatch(MethodArgumentTypeMismatchException exception) {
		return handleApi(ApiException.badRequest("Tham so " + exception.getName() + " khong hop le"));
	}

	@ExceptionHandler(MaxUploadSizeExceededException.class)
	ResponseEntity<ErrorResponse> handleTooLarge(MaxUploadSizeExceededException exception) {
		return handleApi(ApiException.badRequest("File tai len qua lon"));
	}

	@ExceptionHandler(MultipartException.class)
	ResponseEntity<ErrorResponse> handleMultipart(MultipartException exception) {
		return handleApi(ApiException.badRequest("Khong doc duoc du lieu form"));
	}

	@ExceptionHandler(HttpMediaTypeNotSupportedException.class)
	ResponseEntity<ErrorResponse> handleMediaType(HttpMediaTypeNotSupportedException exception) {
		return handleApi(ApiException.badRequest("Content-Type khong duoc ho tro"));
	}

	@ExceptionHandler(HttpRequestMethodNotSupportedException.class)
	ResponseEntity<ErrorResponse> handleMethod(HttpRequestMethodNotSupportedException exception) {
		return ResponseEntity.status(HttpStatus.METHOD_NOT_ALLOWED)
				.body(ErrorResponse.of(ErrorCode.BAD_REQUEST, "Phuong thuc khong duoc ho tro", null));
	}

	@ExceptionHandler(NoResourceFoundException.class)
	ResponseEntity<ErrorResponse> handleNoResource(NoResourceFoundException exception) {
		return handleApi(ApiException.notFound("Khong tim thay"));
	}

	/**
	 * Vi phạm UNIQUE/khoá ngoại lọt qua bước kiểm tra trước (hai request chạy song
	 * song cùng tạo một slug, cùng một idempotencyKey...). Đó là xung đột dữ liệu,
	 * không phải lỗi hệ thống.
	 */
	@ExceptionHandler(DataIntegrityViolationException.class)
	ResponseEntity<ErrorResponse> handleIntegrity(DataIntegrityViolationException exception) {
		log.warn("[api] vi pham rang buoc du lieu: {}", exception.getMostSpecificCause().getMessage());
		return handleApi(ApiException.conflict("Du lieu bi trung hoac dang duoc tham chieu"));
	}

	/** Phòng khi lỗi phân quyền bị ném từ bên trong controller thay vì từ filter. */
	@ExceptionHandler(AccessDeniedException.class)
	ResponseEntity<ErrorResponse> handleAccessDenied(AccessDeniedException exception) {
		return handleApi(ApiException.forbidden("Khong co quyen"));
	}

	@ExceptionHandler(AuthenticationException.class)
	ResponseEntity<ErrorResponse> handleAuthentication(AuthenticationException exception) {
		return handleApi(ApiException.unauthorized());
	}

	@ExceptionHandler(Exception.class)
	ResponseEntity<ErrorResponse> handleUnexpected(Exception exception) {
		log.error("[api] loi khong luong truoc", exception);
		return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
				.body(ErrorResponse.of(ErrorCode.INTERNAL_ERROR, "Loi he thong, vui long thu lai", null));
	}
}
