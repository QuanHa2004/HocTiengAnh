package com.example.backend.content.repository;

import com.example.backend.content.entity.ExerciseOption;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ExerciseOptionRepository extends JpaRepository<ExerciseOption, Long> {

	List<ExerciseOption> findByExerciseIdInOrderByExerciseIdAscPositionAsc(Collection<Long> exerciseIds);

	List<ExerciseOption> findByExerciseIdOrderByPositionAsc(long exerciseId);

	/**
	 * Xoá hàng loạt bằng MỘT câu DELETE, chạy ngay. Không dùng orphanRemoval: khi
	 * flush, Hibernate chèn hàng mới TRƯỚC khi xoá hàng cũ, và các option mới sẽ
	 * đụng UNIQUE (exercise_id, position) của chính những option sắp bị xoá.
	 */
	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("delete from ExerciseOption o where o.exerciseId = :exerciseId")
	void deleteByExerciseId(@Param("exerciseId") long exerciseId);

	@Query("select count(o) from ExerciseOption o where o.imageAssetId = :assetId")
	long countByImageAsset(@Param("assetId") long assetId);
}
