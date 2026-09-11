/**
 * Kho media: ảnh minh hoạ cho câu "chọn hình", tải ảnh lên và phục vụ file.
 *
 * Module khác chỉ tham chiếu ảnh bằng id (media_assets.id) và hỏi đường dẫn qua
 * {@link com.example.backend.media.MediaApi}. Việc "ảnh còn được dùng ở đâu" lại
 * là kiến thức của module nội dung, nên được đảo phụ thuộc qua
 * {@link com.example.backend.media.MediaUsageProbe} — module nội dung cài đặt
 * interface đó, media không cần biết bảng exercises tồn tại.
 */
@ApplicationModule(displayName = "Media")
package com.example.backend.media;

import org.springframework.modulith.ApplicationModule;
