package com.example.backend.learning.repository;

import com.example.backend.learning.entity.LearningEnums.ProgressStatus;
import com.example.backend.learning.entity.UserLessonProgress;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserLessonProgressRepository extends JpaRepository<UserLessonProgress, UserLessonProgress.Id> {

	@Query("select p from UserLessonProgress p where p.id.userId = :userId and p.id.lessonId in :lessonIds")
	List<UserLessonProgress> findByUserAndLessons(
			@Param("userId") long userId,
			@Param("lessonIds") Collection<Integer> lessonIds);

	@Query("select p.id.lessonId from UserLessonProgress p where p.id.userId = :userId and p.status = :status")
	List<Integer> findLessonIdsByStatus(@Param("userId") long userId, @Param("status") ProgressStatus status);

	@Query("select count(p) from UserLessonProgress p where p.id.lessonId in :lessonIds")
	long countByLessonIds(@Param("lessonIds") Collection<Integer> lessonIds);
}
