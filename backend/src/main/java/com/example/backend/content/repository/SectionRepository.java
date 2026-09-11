package com.example.backend.content.repository;

import com.example.backend.content.entity.Section;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SectionRepository extends JpaRepository<Section, Integer> {

	/** Một hàng của cây nội dung: chặng LEFT JOIN phần LEFT JOIN bài. */
	interface TreeRow {
		Integer getSectionId();

		String getSectionTitle();

		String getSectionSubtitle();

		Integer getSectionPosition();

		Boolean getSectionPublished();

		String getSectionColor();

		Integer getUnitId();

		String getUnitTitle();

		Integer getUnitPosition();

		Boolean getUnitPublished();

		String getUnitColor();

		Integer getLessonId();

		String getLessonTitle();

		Integer getLessonPosition();

		Boolean getLessonPublished();

		String getLessonType();

		Long getAttached();
	}

	/**
	 * MỘT truy vấn cho cả cây, gom nhóm ở Java — thay vì N+1 truy vấn theo từng
	 * chặng và từng phần.
	 *
	 * LEFT JOIN là có chủ ý: chặng vừa tạo, chưa có phần nào, vẫn phải hiện ra —
	 * nếu không người soạn tưởng thao tác vừa rồi lỗi và bấm thêm lần nữa.
	 */
	@Query(value = """
			SELECT s.id AS sectionId, s.title AS sectionTitle, s.subtitle AS sectionSubtitle,
			       s.position AS sectionPosition, s.is_published AS sectionPublished, s.color_hex AS sectionColor,
			       u.id AS unitId, u.title AS unitTitle, u.position AS unitPosition,
			       u.is_published AS unitPublished, u.color_hex AS unitColor,
			       l.id AS lessonId, l.title AS lessonTitle, l.position AS lessonPosition,
			       l.is_published AS lessonPublished, l.lesson_type AS lessonType,
			       (SELECT COUNT(*) FROM lesson_exercises le WHERE le.lesson_id = l.id) AS attached
			  FROM sections s
			  LEFT JOIN units   u ON u.section_id = s.id
			  LEFT JOIN lessons l ON l.unit_id = u.id
			 WHERE s.course_id = :courseId
			 ORDER BY s.position, u.position, l.position
			""", nativeQuery = true)
	List<TreeRow> findTree(@Param("courseId") int courseId);

	/**
	 * Vị trí kế tiếp do SERVER tính: hai người soạn cùng bấm "thêm chặng" mà
	 * client tự đoán số thứ tự thì sẽ đụng UNIQUE (course_id, position).
	 */
	@Query("select coalesce(max(s.position), 0) + 1 from Section s where s.courseId = :courseId")
	int nextPosition(@Param("courseId") int courseId);
}
