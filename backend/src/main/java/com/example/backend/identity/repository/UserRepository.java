package com.example.backend.identity.repository;

import com.example.backend.identity.entity.User;
import com.example.backend.identity.entity.UserStatus;
import java.time.Instant;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserRepository extends JpaRepository<User, Long> {

	/** Đăng nhập chấp nhận email HOẶC tên đăng nhập trong cùng một trường. */
	Optional<User> findFirstByEmailOrUsername(String email, String username);

	/** Người dùng ứng với một phiên còn hạn — một truy vấn cho mỗi request có cookie. */
	@Query("""
			select u from User u
			  join AuthSession s on s.userId = u.id
			 where s.sessionToken = :tokenHash
			   and s.expiresAt > :now
			   and u.status = :status
			""")
	Optional<User> findBySessionToken(
			@Param("tokenHash") String tokenHash,
			@Param("now") Instant now,
			@Param("status") UserStatus status);

	@Modifying
	@Query("update User u set u.currentCourseId = :courseId where u.id = :userId")
	int updateCurrentCourse(@Param("userId") long userId, @Param("courseId") Integer courseId);

	/**
	 * Cập nhật dấu vết hoạt động tối đa 5 phút/lần: WHERE lọc sẵn nên phần lớn
	 * request chỉ tốn một lần tra khoá chính, không ghi gì.
	 */
	@Modifying
	@Query("""
			update User u set u.lastActiveAt = :now
			 where u.id = :userId
			   and (u.lastActiveAt is null or u.lastActiveAt < :threshold)
			""")
	int touchLastActive(
			@Param("userId") long userId,
			@Param("now") Instant now,
			@Param("threshold") Instant threshold);
}
