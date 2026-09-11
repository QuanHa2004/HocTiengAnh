package com.example.backend.identity;

import java.time.DateTimeException;
import java.time.ZoneId;

/**
 * Người đang đăng nhập — principal của Spring Security, nạp lại từ database ở
 * MỖI request (xem SessionAuthenticationFilter). Vì vậy đổi vai trò hay khoá tài
 * khoản có hiệu lực ngay ở request kế tiếp, không phải chờ token hết hạn.
 */
public record CurrentUser(
		long id,
		String publicId,
		String email,
		String username,
		String displayName,
		String avatarUrl,
		String timezone,
		String locale,
		UserRole role,
		Integer currentCourseId) {

	public static final ZoneId DEFAULT_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

	public boolean canEditContent() {
		return role.canEditContent();
	}

	/** Múi giờ quyết định "hôm nay" là ngày nào khi tính streak. */
	public ZoneId zone() {
		try {
			return timezone == null ? DEFAULT_ZONE : ZoneId.of(timezone);
		} catch (DateTimeException exception) {
			return DEFAULT_ZONE;
		}
	}
}
