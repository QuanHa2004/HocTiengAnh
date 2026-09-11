package com.example.backend.content.entity;

import com.example.backend.shared.persistence.AssignedIdEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.io.Serializable;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * Bảng nối bài học <-> câu hỏi. Khoá chính (lesson_id, position): đổi chỗ hai câu
 * là đụng khoá chính giữa chừng, nên danh sách luôn được thay CẢ LƯỢT.
 */
@Entity
@Table(name = "lesson_exercises")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class LessonExercise extends AssignedIdEntity<LessonExercise.Id> {

	@Embeddable
	@Getter
	@EqualsAndHashCode
	@NoArgsConstructor(access = AccessLevel.PROTECTED)
	@AllArgsConstructor
	public static class Id implements Serializable {

		@Column(name = "lesson_id")
		private Integer lessonId;

		@Column(name = "position")
		private Integer position;
	}

	@EmbeddedId
	private Id id;

	@Column(name = "exercise_id", nullable = false)
	private Long exerciseId;

	@Column(name = "is_required", nullable = false)
	private boolean required = true;

	public LessonExercise(int lessonId, int position, long exerciseId) {
		this.id = new Id(lessonId, position);
		this.exerciseId = exerciseId;
	}
}
