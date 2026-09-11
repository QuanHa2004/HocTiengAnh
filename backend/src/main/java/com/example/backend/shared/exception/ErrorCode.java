package com.example.backend.shared.exception;

/**
 * Mã lỗi trả về cho client. Dùng mã cố định thay vì chuỗi tiếng Việt để giao
 * diện tự quyết cách hiển thị (mở modal hết tim, chuyển trang đăng nhập...).
 */
public enum ErrorCode {
	BAD_REQUEST,
	UNAUTHORIZED,
	FORBIDDEN,
	NOT_FOUND,
	CONFLICT,
	VALIDATION_ERROR,
	NO_HEARTS,
	LESSON_LOCKED,
	SESSION_NOT_ACTIVE,
	SESSION_INCOMPLETE,
	INTERNAL_ERROR
}
