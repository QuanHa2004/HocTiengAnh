/**
 * Nội dung học: ngôn ngữ, khoá học, chặng, phần, bài học, kho câu hỏi — và toàn
 * bộ khu soạn nội dung /api/admin/**.
 *
 * Module học tập đọc nội dung qua {@link com.example.backend.content.ContentApi}
 * (chỉ đọc). Chiều ngược lại — "khoá này đã có ai học chưa" trước khi cho xoá —
 * được đảo phụ thuộc qua {@link com.example.backend.content.LearnerActivityProbe},
 * để không sinh vòng phụ thuộc content <-> learning.
 */
@ApplicationModule(displayName = "Content", allowedDependencies = {"shared", "media"})
package com.example.backend.content;

import org.springframework.modulith.ApplicationModule;
