package com.example.backend.learning.repository;

import com.example.backend.learning.entity.UserUnitProgress;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserUnitProgressRepository extends JpaRepository<UserUnitProgress, UserUnitProgress.Id> {

	@Query("select p from UserUnitProgress p where p.id.userId = :userId")
	List<UserUnitProgress> findByUserId(@Param("userId") long userId);
}
