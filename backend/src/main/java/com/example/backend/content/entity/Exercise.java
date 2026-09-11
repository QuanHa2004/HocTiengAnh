package com.example.backend.content.entity;

import com.example.backend.content.ExerciseType;
import com.example.backend.content.GraderType;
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
 * Câu hỏi trong KHO của một khoá học — không gắn cứng vào bài nào.
 *
 * Gắn vào bài qua lesson_exercises, nên một câu dùng lại được cho bài học chính,
 * bài kiểm tra và bài luyện tập mà không nhân bản dữ liệu. Các lựa chọn nằm ở
 * bảng con exercise_options; cố ý không map thành @OneToMany vì khi sửa câu hỏi ta
 * xoá sạch rồi chèn lại option (xem ExerciseAdminService.writeOptions).
 */
@Entity
@Table(name = "exercises")
@Getter
@Setter
@NoArgsConstructor
public class Exercise {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "course_id", nullable = false)
	private Integer courseId;

	@Column(nullable = false)
	private ExerciseType type;

	@Column(name = "prompt_text", length = 500)
	private String promptText;

	@Column(name = "prompt_translation", length = 500)
	private String promptTranslation;

	@Column(length = 150)
	private String instruction;

	@Column(name = "audio_asset_id")
	private Long audioAssetId;

	@Column(name = "image_asset_id")
	private Long imageAssetId;

	@Column(name = "correct_answer", length = 500)
	private String correctAnswer;

	/** Cột JSON: mảng các đáp án khác được chấp nhận. Chỉ đọc/ghi nguyên chuỗi. */
	@Column(name = "answer_alternatives", columnDefinition = "json")
	private String answerAlternatives;

	@Column(nullable = false)
	private GraderType grader = GraderType.CHOICE;

	@Column(length = 500)
	private String explanation;

	@Column(nullable = false)
	private int difficulty = 2;

	@Column(name = "xp_reward", nullable = false)
	private int xpReward = 1;

	/** Cột JSON riêng theo dạng bài: blankIndex, pairCount... */
	@Column(columnDefinition = "json")
	private String config;

	@Column(name = "stat_attempts", nullable = false)
	private int statAttempts;

	@Column(name = "stat_correct", nullable = false)
	private int statCorrect;

	@Column(name = "is_active", nullable = false)
	private boolean active = true;

	@Column(name = "created_at", insertable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at", insertable = false, updatable = false)
	private Instant updatedAt;
}
