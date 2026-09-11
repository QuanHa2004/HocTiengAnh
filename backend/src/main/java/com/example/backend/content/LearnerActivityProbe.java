package com.example.backend.content;

import java.util.Collection;

/**
 * Hỏi "đã có học viên học nội dung này chưa" trước khi cho xoá.
 *
 * Khoá ngoại tới nội dung để ON DELETE CASCADE, nên xoá một bài đã có người học
 * là mất luôn tiến độ của họ. Module học tập — nơi sở hữu dữ liệu tiến độ — cài
 * đặt interface này; module nội dung chỉ biết interface, không biết bảng nào.
 */
public interface LearnerActivityProbe {

	long enrollmentCount(int courseId);

	long progressCount(Collection<Integer> lessonIds);
}
