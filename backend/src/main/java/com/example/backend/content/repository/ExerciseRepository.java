package com.example.backend.content.repository;

import com.example.backend.content.entity.Exercise;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ExerciseRepository extends JpaRepository<Exercise, Long> {

	interface ExerciseSummaryRow {
		Long getId();

		String getType();

		String getPromptText();

		String getInstruction();

		Integer getDifficulty();

		Boolean getActive();

		Integer getAttempts();

		Integer getCorrect();

		/** Số bài đang dùng câu này: 0 = soạn rồi mà quên gắn; >1 = sửa sẽ ảnh hưởng nhiều bài. */
		Long getUsedIn();
	}

	/** Kho câu hỏi của một khoá, có lọc. Tham số null nghĩa là không lọc theo tiêu chí đó. */
	@Query(value = """
			SELECT e.id, e.type, e.prompt_text AS promptText, e.instruction, e.difficulty,
			       e.is_active AS active, e.stat_attempts AS attempts, e.stat_correct AS correct,
			       (SELECT COUNT(*) FROM lesson_exercises le WHERE le.exercise_id = e.id) AS usedIn
			  FROM exercises e
			 WHERE e.course_id = :courseId
			   AND (:type IS NULL OR e.type = :type)
			   AND (:pattern IS NULL OR e.prompt_text LIKE :pattern OR e.correct_answer LIKE :pattern)
			   AND (:unusedOnly = FALSE OR NOT EXISTS (SELECT 1 FROM lesson_exercises le WHERE le.exercise_id = e.id))
			   AND (:activeOnly = FALSE OR e.is_active = 1)
			 ORDER BY e.id DESC
			 LIMIT :limit
			""", nativeQuery = true)
	List<ExerciseSummaryRow> search(
			@Param("courseId") int courseId,
			@Param("type") String type,
			@Param("pattern") String pattern,
			@Param("unusedOnly") boolean unusedOnly,
			@Param("activeOnly") boolean activeOnly,
			@Param("limit") int limit);

	List<Exercise> findByIdInAndActiveTrue(Collection<Long> ids);

	@Query("select e.id from Exercise e where e.id in :ids and e.courseId = :courseId")
	List<Long> findIdsInCourse(@Param("ids") Collection<Long> ids, @Param("courseId") int courseId);

	@Query("select count(e) from Exercise e where e.imageAssetId = :assetId")
	long countByImageAsset(@Param("assetId") long assetId);
}
