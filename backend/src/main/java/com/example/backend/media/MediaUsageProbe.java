package com.example.backend.media;

/**
 * Hỏi "ảnh này còn được dùng ở bao nhiêu chỗ" trước khi xoá.
 *
 * Khoá ngoại tới media_assets để ON DELETE SET NULL, nghĩa là xoá ảnh sẽ âm
 * thầm biến lựa chọn thành ô trống — câu hỏi vẫn hợp lệ với database nhưng người
 * học nhìn thấy một ô rỗng không bấm được. Module sở hữu các bảng tham chiếu ảnh
 * cài đặt interface này.
 */
public interface MediaUsageProbe {

	long countUsages(long assetId);
}
