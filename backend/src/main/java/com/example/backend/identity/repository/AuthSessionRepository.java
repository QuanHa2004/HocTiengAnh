package com.example.backend.identity.repository;

import com.example.backend.identity.entity.AuthSession;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AuthSessionRepository extends JpaRepository<AuthSession, Long> {

	@Modifying
	@Query("delete from AuthSession s where s.sessionToken = :tokenHash")
	int deleteByTokenHash(@Param("tokenHash") String tokenHash);

	/** Đăng xuất mọi thiết bị — dùng khi mật khẩu bị đổi. */
	@Modifying
	@Query("delete from AuthSession s where s.userId = :userId")
	int deleteByUserId(@Param("userId") long userId);
}
