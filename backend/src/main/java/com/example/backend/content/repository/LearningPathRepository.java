package com.example.backend.content.repository;

import com.example.backend.content.entity.Lesson;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

/**
 * Đọc view v_learning_path — cây bài học đã làm phẳng, chỉ gồm nội dung đã xuất
 * bản, đánh số path_index bằng ROW_NUMBER() theo chặng -> phần -> bài.
 */
public interface LearningPathRepository extends Repository<Lesson, Integer> {

	interface PathRow {
		Integer getSectionId();

		Integer getSectionPos();

		String getSectionTitle();

		String getSectionColor();

		Integer getUnitId();

		Integer getUnitPos();

		String getUnitTitle();

		String getUnitDescription();

		String getUnitColor();

		Integer getLessonCount();

		Integer getLessonId();

		Integer getLessonPos();

		String getLessonTitle();

		String getLessonType();

		Integer getXpReward();

		Long getPathIndex();
	}

	interface PositionRow {
		Integer getCourseId();

		Long getPathIndex();
	}

	@Query(value = """
			SELECT section_id AS sectionId, section_pos AS sectionPos, section_title AS sectionTitle,
			       section_color AS sectionColor, unit_id AS unitId, unit_pos AS unitPos,
			       unit_title AS unitTitle, unit_description AS unitDescription, unit_color AS unitColor,
			       lesson_count AS lessonCount, lesson_id AS lessonId, lesson_pos AS lessonPos,
			       lesson_title AS lessonTitle, lesson_type AS lessonType, xp_reward AS xpReward,
			       path_index AS pathIndex
			  FROM v_learning_path
			 WHERE course_id = :courseId
			 ORDER BY path_index
			""", nativeQuery = true)
	List<PathRow> findByCourse(@Param("courseId") int courseId);

	@Query(value = """
			SELECT course_id AS courseId, path_index AS pathIndex
			  FROM v_learning_path WHERE lesson_id = :lessonId LIMIT 1
			""", nativeQuery = true)
	Optional<PositionRow> findPosition(@Param("lessonId") int lessonId);

	@Query(value = """
			SELECT lesson_id FROM v_learning_path
			 WHERE course_id = :courseId AND path_index = :pathIndex LIMIT 1
			""", nativeQuery = true)
	Optional<Integer> findLessonAt(@Param("courseId") int courseId, @Param("pathIndex") int pathIndex);
}
