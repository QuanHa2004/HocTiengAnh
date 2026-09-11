package com.example.backend.learning.repository;

import com.example.backend.learning.entity.LearningEnums.SessionState;
import com.example.backend.learning.entity.LessonSession;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface LessonSessionRepository extends JpaRepository<LessonSession, Long> {

	/** Nạp phiên và kiểm tra quyền sở hữu trong cùng một truy vấn. */
	Optional<LessonSession> findByIdAndUserId(long id, long userId);

	/**
	 * Khoá hàng phiên (SELECT ... FOR UPDATE) trước khi chấm hoặc chốt bài: chặn
	 * double-submit từ hai tab và retry mạng.
	 */
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select s from LessonSession s where s.id = :id and s.userId = :userId")
	Optional<LessonSession> findOwnedForUpdate(@Param("id") long id, @Param("userId") long userId);

	Optional<LessonSession> findByIdempotencyKeyAndUserId(String idempotencyKey, long userId);

	/** Dùng index idx_sess_user_active (user_id, state), không quét lịch sử. */
	Optional<LessonSession> findFirstByUserIdAndStateOrderByIdDesc(long userId, SessionState state);

	Optional<LessonSession> findFirstByUserIdAndLessonIdAndStateOrderByIdDesc(
			long userId, int lessonId, SessionState state);

	/** Dùng index idx_sess_user_time (user_id, started_at DESC) nên đã sắp sẵn. */
	List<LessonSession> findByUserIdOrderByStartedAtDesc(long userId, Limit limit);
}
