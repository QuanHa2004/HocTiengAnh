/**
 * Học tập: ghi danh, cây bài học của từng người, phiên làm bài, chấm bài, tim,
 * XP, streak và mục tiêu ngày.
 *
 * Phụ thuộc một chiều vào nội dung (đọc qua ContentApi) và định danh (người đang
 * đăng nhập, sự kiện đăng ký). Không module nào phụ thuộc ngược lại vào đây —
 * chỗ nào module khác cần dữ liệu học tập thì module này cài đặt interface của
 * họ (LearnerActivityProbe).
 */
@ApplicationModule(displayName = "Learning", allowedDependencies = {"shared", "content", "identity"})
package com.example.backend.learning;

import org.springframework.modulith.ApplicationModule;
