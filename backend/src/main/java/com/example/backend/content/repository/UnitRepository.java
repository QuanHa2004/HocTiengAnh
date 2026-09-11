package com.example.backend.content.repository;

import com.example.backend.content.entity.Unit;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UnitRepository extends JpaRepository<Unit, Integer> {

	interface UnitInfoRow {
		Integer getId();

		Integer getCourseId();

		String getTitle();

		String getDescription();

		String getColorHex();

		Integer getLessonCount();

		String getSectionTitle();
	}

	@Query("select coalesce(max(u.position), 0) + 1 from Unit u where u.sectionId = :sectionId")
	int nextPosition(@Param("sectionId") int sectionId);

	/**
	 * Đồng bộ cột cache units.lesson_count — chỉ đếm bài ĐÃ xuất bản, vì cây bài
	 * học đọc cột này. Quên cập nhật thì cây vẽ thiếu hoặc thừa node.
	 */
	@Modifying(flushAutomatically = true)
	@Query(value = """
			UPDATE units u
			   SET u.lesson_count = (SELECT COUNT(*) FROM lessons l WHERE l.unit_id = u.id AND l.is_published = 1)
			 WHERE u.id = :unitId
			""", nativeQuery = true)
	void syncLessonCount(@Param("unitId") int unitId);

	@Query(value = """
			SELECT u.id, u.course_id AS courseId, u.title, u.description, u.color_hex AS colorHex,
			       u.lesson_count AS lessonCount, s.title AS sectionTitle
			  FROM units u
			  JOIN sections s ON s.id = u.section_id
			 WHERE u.id = :unitId AND u.is_published = 1
			""", nativeQuery = true)
	Optional<UnitInfoRow> findPublishedInfo(@Param("unitId") int unitId);
}
