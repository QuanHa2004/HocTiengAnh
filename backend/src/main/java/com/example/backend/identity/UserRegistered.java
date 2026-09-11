package com.example.backend.identity;

/**
 * Vừa tạo tài khoản. Phát ra BÊN TRONG transaction đăng ký và được nghe đồng bộ:
 * người nghe (module học tập) tạo hàng user_stats trong cùng transaction đó.
 * Thiếu hàng ấy thì tài khoản đăng nhập được mà không có tim — lỗi rất khó truy,
 * nên hoặc cả hai cùng được ghi, hoặc không có gì.
 *
 * @param courseId khoá học chọn ngay lúc đăng ký, có thể null
 */
public record UserRegistered(long userId, Integer courseId) {
}
