package com.example.backend.learning.repository;

import com.example.backend.learning.entity.SessionAnswer;
import java.util.List;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SessionAnswerRepository extends JpaRepository<SessionAnswer, Long> {

	/**
	 * Số câu KHÁC NHAU đã trả lời đúng. DISTINCT là chống gian lận: không có nó thì
	 * trả lời đi trả lời lại một câu dễ là đủ số lần để kết thúc bài sớm.
	 */
	@Query("select count(distinct a.exerciseId) from SessionAnswer a where a.sessionId = :sessionId and a.correct = true")
	long countDistinctCorrect(@Param("sessionId") long sessionId);

	@Query("select distinct a.exerciseId from SessionAnswer a where a.sessionId = :sessionId and a.correct = true")
	List<Long> findCorrectExerciseIds(@Param("sessionId") long sessionId);

	long countBySessionId(long sessionId);

	long countBySessionIdAndExerciseId(long sessionId, long exerciseId);

	/** Các lượt gần nhất trước — để đếm chuỗi đúng liên tiếp tính tới câu mới nhất. */
	@Query("select a.correct from SessionAnswer a where a.sessionId = :sessionId order by a.id desc")
	List<Boolean> findRecentResults(@Param("sessionId") long sessionId, Limit limit);
}
