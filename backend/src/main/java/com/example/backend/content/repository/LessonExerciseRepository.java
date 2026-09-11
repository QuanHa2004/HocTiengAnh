package com.example.backend.content.repository;

import com.example.backend.content.entity.LessonExercise;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface LessonExerciseRepository extends JpaRepository<LessonExercise, LessonExercise.Id> {

	interface AttachedRow {
		Integer getPosition();

		Long getId();

		String getType();

		String getPromptText();

		String getInstruction();

		Integer getDifficulty();

		Boolean getActive();
	}

	interface UsedInRow {
		Integer getLessonId();

		String getTitle();

		Integer getPosition();
	}

	/** Câu đang bật của một bài, đúng thứ tự trong bài, tối đa :limit câu. */
	@Query(value = """
			SELECT le.exercise_id
			  FROM lesson_exercises le
			  JOIN exercises e ON e.id = le.exercise_id AND e.is_active = 1
			 WHERE le.lesson_id = :lessonId
			 ORDER BY le.position
			 LIMIT :limit
			""", nativeQuery = true)
	List<Long> findActiveExerciseIds(@Param("lessonId") int lessonId, @Param("limit") int limit);

	@Query("select le.exerciseId from LessonExercise le where le.id.lessonId = :lessonId order by le.id.position")
	List<Long> findExerciseIds(@Param("lessonId") int lessonId);

	@Query("select count(le) > 0 from LessonExercise le where le.id.lessonId in :lessonIds and le.exerciseId = :exerciseId")
	boolean existsInLessons(@Param("lessonIds") Collection<Integer> lessonIds, @Param("exerciseId") long exerciseId);

	/** Kho câu cho bài luyện tập: mọi câu đang bật thuộc các bài cho trước của khoá học. */
	@Query(value = """
			SELECT DISTINCT le.exercise_id
			  FROM lesson_exercises le
			  JOIN lessons   l ON l.id = le.lesson_id AND l.course_id = :courseId
			  JOIN exercises e ON e.id = le.exercise_id AND e.is_active = 1
			 WHERE le.lesson_id IN (:lessonIds)
			 ORDER BY le.exercise_id
			""", nativeQuery = true)
	List<Long> findActiveExerciseIdsOfLessons(
			@Param("courseId") int courseId,
			@Param("lessonIds") Collection<Integer> lessonIds);

	@Query(value = """
			SELECT le.position, e.id, e.type, e.prompt_text AS promptText, e.instruction,
			       e.difficulty, e.is_active AS active
			  FROM lesson_exercises le
			  JOIN exercises e ON e.id = le.exercise_id
			 WHERE le.lesson_id = :lessonId
			 ORDER BY le.position
			""", nativeQuery = true)
	List<AttachedRow> findAttached(@Param("lessonId") int lessonId);

	@Query(value = """
			SELECT le.lesson_id AS lessonId, l.title, l.position
			  FROM lesson_exercises le
			  JOIN lessons l ON l.id = le.lesson_id
			 WHERE le.exercise_id = :exerciseId
			 ORDER BY le.lesson_id
			""", nativeQuery = true)
	List<UsedInRow> findUsage(@Param("exerciseId") long exerciseId);

	@Query("select count(le) from LessonExercise le where le.exerciseId = :exerciseId")
	long countByExerciseId(@Param("exerciseId") long exerciseId);

	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("delete from LessonExercise le where le.id.lessonId = :lessonId")
	void deleteByLessonId(@Param("lessonId") int lessonId);
}
