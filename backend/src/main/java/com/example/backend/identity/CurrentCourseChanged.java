package com.example.backend.identity;

/**
 * Người dùng đổi khoá học đang theo qua PATCH /api/me. Nghe đồng bộ trong cùng
 * transaction: người nghe kiểm tra khoá học có tồn tại và ghi danh luôn — ném lỗi
 * là cả thao tác đổi khoá bị huỷ, tránh trạng thái "đang học khoá chưa ghi danh".
 */
public record CurrentCourseChanged(long userId, int courseId) {
}
