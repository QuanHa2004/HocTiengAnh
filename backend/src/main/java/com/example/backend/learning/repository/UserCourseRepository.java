package com.example.backend.learning.repository;

import com.example.backend.learning.entity.UserCourse;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserCourseRepository extends JpaRepository<UserCourse, UserCourse.Id> {

	/**
	 * Ghi danh IDEMPOTENT trong một câu lệnh: bấm hai lần không tạo hai hàng, ghi
	 * danh lại khoá đã bỏ thì bật lại chứ không mất tiến độ cũ. Làm bằng "tìm rồi
	 * chèn" ở Java thì hai request song song vẫn có thể cùng chèn và đụng khoá chính.
	 */
	@Modifying(flushAutomatically = true)
	@Query(value = """
			INSERT INTO user_courses (user_id, course_id) VALUES (:userId, :courseId)
			ON DUPLICATE KEY UPDATE is_active = 1
			""", nativeQuery = true)
	void ensureEnrolled(@Param("userId") long userId, @Param("courseId") int courseId);

	@Query("select uc from UserCourse uc where uc.id.userId = :userId")
	List<UserCourse> findByUserId(@Param("userId") long userId);

	@Query("select count(uc) from UserCourse uc where uc.id.courseId = :courseId")
	long countByCourseId(@Param("courseId") int courseId);
}
