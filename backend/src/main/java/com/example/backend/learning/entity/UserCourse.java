package com.example.backend.learning.entity;

import com.example.backend.shared.persistence.AssignedIdEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.io.Serializable;
import java.time.Instant;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Ghi danh khoá học. Khoá chính (user_id, course_id) đặt user_id đứng đầu:
 * InnoDB lưu dữ liệu theo khoá chính, nên mọi khoá học của một người nằm liền
 * nhau trên đĩa — đọc là một range scan.
 */
@Entity
@Table(name = "user_courses")
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class UserCourse extends AssignedIdEntity<UserCourse.Id> {

	@Embeddable
	@Getter
	@EqualsAndHashCode
	@NoArgsConstructor(access = AccessLevel.PROTECTED)
	@AllArgsConstructor
	public static class Id implements Serializable {

		@Column(name = "user_id")
		private Long userId;

		@Column(name = "course_id")
		private Integer courseId;
	}

	@EmbeddedId
	private Id id;

	@Column(name = "xp_in_course")
	private int xpInCourse;

	@Column(name = "lessons_completed")
	private int lessonsCompleted;

	@Column(name = "current_lesson_id")
	private Integer currentLessonId;

	@Column(name = "is_active")
	private boolean active = true;

	@Column(name = "enrolled_at", insertable = false, updatable = false)
	private Instant enrolledAt;

	@Column(name = "last_studied_at")
	private Instant lastStudiedAt;
}
