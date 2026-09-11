/**
 * Định danh: tài khoản, phiên đăng nhập, hồ sơ, cài đặt cá nhân và cấu hình
 * Spring Security.
 *
 * Module này KHÔNG phụ thuộc module nghiệp vụ nào. Những việc cần module khác
 * làm hộ (tạo chỉ số tim/XP khi đăng ký, ghi danh khi đổi khoá học) được phát ra
 * dưới dạng sự kiện — {@link com.example.backend.identity.UserRegistered},
 * {@link com.example.backend.identity.CurrentCourseChanged} — để module học tập
 * tự lắng nghe.
 */
@ApplicationModule(displayName = "Identity")
package com.example.backend.identity;

import org.springframework.modulith.ApplicationModule;
