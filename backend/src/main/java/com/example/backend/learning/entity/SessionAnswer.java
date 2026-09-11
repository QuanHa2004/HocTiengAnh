package com.example.backend.learning.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Từng lượt trả lời — bảng lớn nhất hệ thống. exercise_id cố ý KHÔNG có khoá
 * ngoại: lịch sử làm bài không bị ảnh hưởng khi câu hỏi đổi nội dung, và sau này
 * phân mảnh bảng theo tháng không vướng (MySQL cấm FK trên bảng phân mảnh).
 */
@Entity
@Table(name = "session_answers")
@Getter
@Setter
@NoArgsConstructor
public class SessionAnswer {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "session_id", nullable = false)
	private Long sessionId;

	@Column(name = "exercise_id", nullable = false)
	private Long exerciseId;

	/** Câu thứ mấy trong phiên (tối đa 255 — cột TINYINT UNSIGNED). */
	private int position;

	@Column(name = "is_correct")
	private boolean correct;

	/** true = câu sai được đẩy lại cuối bài rồi làm lại. */
	@Column(name = "is_retry")
	private boolean retry;

	/** Đáp án thô, phục vụ phân tích người học hay sai kiểu gì. */
	@Column(name = "user_answer", length = 500)
	private String userAnswer;

	@Column(name = "time_taken_ms")
	private int timeTakenMs;

	@Column(name = "answered_at", nullable = false)
	private Instant answeredAt;
}
