package com.example.backend.content.repository;

import com.example.backend.content.entity.Course;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CourseRepository extends JpaRepository<Course, Integer> {

	/** Một dòng ở trang quản trị: khoá học kèm số liệu tổng hợp. */
	interface AdminCourseRow {
		Integer getId();

		String getSlug();

		String getTitle();

		String getDescription();

		String getStatus();

		Integer getPosition();

		Long getSectionCount();

		Long getUnitCount();

		Long getLessonCount();

		Long getExerciseCount();

		/** Câu đã soạn mà chưa gắn vào bài nào — người học sẽ không bao giờ thấy. */
		Long getOrphanCount();
	}

	interface CatalogRow {
		Integer getId();

		String getSlug();

		String getTitle();

		String getDescription();

		Integer getContentVersion();

		String getFromFlag();

		String getLearnFlag();

		String getLearningLanguage();

		Long getTotalLessons();
	}

	interface CourseInfoRow {
		Integer getId();

		String getTitle();

		String getFlag();

		Integer getContentVersion();

		String getStatus();
	}

	boolean existsBySlug(String slug);

	@Query(value = """
			SELECT c.id, c.slug, c.title, c.description, c.status, c.position,
			       (SELECT COUNT(*) FROM sections  s WHERE s.course_id = c.id) AS sectionCount,
			       (SELECT COUNT(*) FROM units     u WHERE u.course_id = c.id) AS unitCount,
			       (SELECT COUNT(*) FROM lessons   l WHERE l.course_id = c.id) AS lessonCount,
			       (SELECT COUNT(*) FROM exercises e WHERE e.course_id = c.id) AS exerciseCount,
			       (SELECT COUNT(*) FROM exercises e
			         WHERE e.course_id = c.id
			           AND NOT EXISTS (SELECT 1 FROM lesson_exercises le WHERE le.exercise_id = e.id)) AS orphanCount
			  FROM courses c
			 ORDER BY c.position, c.id
			""", nativeQuery = true)
	List<AdminCourseRow> adminOverview();

	@Query(value = """
			SELECT c.id, c.slug, c.title, c.description, c.content_version AS contentVersion,
			       lf.flag_emoji AS fromFlag, ll.flag_emoji AS learnFlag, ll.native_name AS learningLanguage,
			       (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id AND l.is_published = 1) AS totalLessons
			  FROM courses c
			  JOIN languages lf ON lf.id = c.from_language_id
			  JOIN languages ll ON ll.id = c.learning_language_id
			 WHERE c.status = 'published'
			 ORDER BY c.position, c.id
			""", nativeQuery = true)
	List<CatalogRow> publishedCatalog();

	@Query(value = """
			SELECT c.id, c.title, l.flag_emoji AS flag, c.content_version AS contentVersion, c.status
			  FROM courses c
			  JOIN languages l ON l.id = c.learning_language_id
			 WHERE c.id = :courseId
			""", nativeQuery = true)
	Optional<CourseInfoRow> findInfo(@Param("courseId") int courseId);

	@Query("select coalesce(max(c.position), 0) + 1 from Course c")
	int nextPosition();

	/** Tăng content_version để client biết cache nội dung cũ đã hết hạn. */
	@Modifying(flushAutomatically = true)
	@Query("update Course c set c.contentVersion = c.contentVersion + 1 where c.id = :courseId")
	void bumpContentVersion(@Param("courseId") int courseId);
}
