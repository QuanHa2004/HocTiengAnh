package com.example.backend.content.entity;

import com.example.backend.content.LessonType;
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

/** Bài học — MỘT node tròn trên đường zigzag ở màn Học. */
@Entity
@Table(name = "lessons")
@Getter
@Setter
@NoArgsConstructor
public class Lesson {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Integer id;

	@Column(name = "course_id", nullable = false)
	private Integer courseId;

	@Column(name = "unit_id", nullable = false)
	private Integer unitId;

	@Column(nullable = false)
	private int position;

	/** null = hiển thị "Bài {position}". */
	@Column(length = 120)
	private String title;

	@Column(name = "lesson_type", nullable = false)
	private LessonType lessonType = LessonType.LESSON;

	/** Số câu mỗi lượt học — LIMIT khi bắt đầu bài. Xem LessonRepository.syncExerciseCount. */
	@Column(name = "exercise_count", nullable = false)
	private int exerciseCount = 1;

	@Column(name = "xp_reward", nullable = false)
	private int xpReward = 10;

	@Column(name = "is_published", nullable = false)
	private boolean published;

	@Column(name = "created_at", insertable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at", insertable = false, updatable = false)
	private Instant updatedAt;
}
