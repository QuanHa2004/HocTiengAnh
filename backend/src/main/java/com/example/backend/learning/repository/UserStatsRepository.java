package com.example.backend.learning.repository;

import com.example.backend.learning.entity.UserStats;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserStatsRepository extends JpaRepository<UserStats, Long> {

	/**
	 * SELECT ... FOR UPDATE: mọi thao tác đổi tim/XP/streak đi qua đây, nên hai
	 * request song song của cùng một người (hai tab, retry mạng) phải xếp hàng chứ
	 * không đọc cùng một giá trị cũ rồi ghi đè lên nhau.
	 */
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select s from UserStats s where s.userId = :userId")
	Optional<UserStats> findForUpdate(@Param("userId") long userId);
}
