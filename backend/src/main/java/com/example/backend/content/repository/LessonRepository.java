package com.example.backend.content.repository;

import com.example.backend.content.entity.Lesson;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface LessonRepository extends JpaRepository<Lesson, Integer> {

	/** Bài học kèm tên phần/khoá và trạng thái xuất bản của khoá. */
	interface LessonInfoRow {
		Integer getId();

		Integer getCourseId();

		Integer getUnitId();

		String getUnitTitle();

		String getCourseTitle();

		String getCourseStatus();

		Integer getPosition();

		String getTitle();

		String getLessonType();

		Integer getExerciseCount();

		Integer getXpReward();

		Boolean getPublished();

		/** units.lesson_count — số bài đã xuất bản của phần, để biết phần đã hoàn thành chưa. */
		Integer getUnitLessonCount();
	}

	String INFO_SELECT = """
			SELECT l.id, l.course_id AS courseId, l.unit_id AS unitId, u.title AS unitTitle,
			       u.lesson_count AS unitLessonCount,
			       c.title AS courseTitle, c.status AS courseStatus, l.position, l.title,
			       l.lesson_type AS lessonType, l.exercise_count AS exerciseCount,
			       l.xp_reward AS xpReward, l.is_published AS published
			  FROM lessons l
			  JOIN units   u ON u.id = l.unit_id
			  JOIN courses c ON c.id = l.course_id
			""";

	@Query(value = INFO_SELECT + " WHERE l.id = :lessonId", nativeQuery = true)
	Optional<LessonInfoRow> findInfo(@Param("lessonId") int lessonId);

	@Query(value = INFO_SELECT + " WHERE l.id IN (:lessonIds)", nativeQuery = true)
	List<LessonInfoRow> findInfos(@Param("lessonIds") Collection<Integer> lessonIds);

	@Query(value = INFO_SELECT + " WHERE l.unit_id = :unitId AND l.is_published = 1 ORDER BY l.position",
			nativeQuery = true)
	List<LessonInfoRow> findPublishedInfosOfUnit(@Param("unitId") int unitId);

	@Query("select coalesce(max(l.position), 0) + 1 from Lesson l where l.unitId = :unitId")
	int nextPosition(@Param("unitId") int unitId);

	@Query("select l.id from Lesson l where l.unitId = :unitId")
	List<Integer> findIdsByUnitId(@Param("unitId") int unitId);

	@Query("select l.id from Lesson l, Unit u where u.id = l.unitId and u.sectionId = :sectionId")
	List<Integer> findIdsBySectionId(@Param("sectionId") int sectionId);

	/**
	 * exercise_count = đúng số câu đang gắn vào bài (tối thiểu 1), để không có
	 * câu nào bị LIMIT cắt mất một cách khó hiểu khi bắt đầu bài.
	 */
	@Modifying(flushAutomatically = true)
	@Query(value = """
			UPDATE lessons l
			   SET l.exercise_count = GREATEST(1, (SELECT COUNT(*) FROM lesson_exercises le WHERE le.lesson_id = l.id))
			 WHERE l.id = :lessonId
			""", nativeQuery = true)
	void syncExerciseCount(@Param("lessonId") int lessonId);
}
