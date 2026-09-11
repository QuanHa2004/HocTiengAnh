package com.example.backend.learning.mapper;

import com.example.backend.learning.dto.SessionDtos.SessionSummary;
import com.example.backend.learning.dto.StatsDtos.Totals;
import com.example.backend.learning.entity.LessonSession;
import com.example.backend.learning.entity.UserStats;
import java.time.Instant;
import org.mapstruct.Mapper;

@Mapper
public interface LearningMapper {

	SessionSummary toSummary(LessonSession session);

	Totals toTotals(UserStats stats);

	default String isoInstant(Instant instant) {
		return instant == null ? null : instant.toString();
	}
}
