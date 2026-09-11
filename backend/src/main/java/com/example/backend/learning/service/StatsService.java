package com.example.backend.learning.service;

import com.example.backend.content.ContentApi;
import com.example.backend.content.ContentModels.LessonInfo;
import com.example.backend.identity.CurrentUser;
import com.example.backend.identity.UserDirectory;
import com.example.backend.learning.dto.StatsDtos.HeaderCourse;
import com.example.backend.learning.dto.StatsDtos.HeaderStats;
import com.example.backend.learning.dto.StatsDtos.HeaderUser;
import com.example.backend.learning.dto.StatsDtos.HistoryItem;
import com.example.backend.learning.dto.StatsDtos.StreakState;
import com.example.backend.learning.dto.StatsDtos.Totals;
import com.example.backend.learning.dto.StatsDtos.XpState;
import com.example.backend.learning.entity.LearningEnums.SessionMode;
import com.example.backend.learning.entity.LessonSession;
import com.example.backend.learning.entity.UserStats;
import com.example.backend.learning.mapper.LearningMapper;
import com.example.backend.learning.repository.LessonSessionRepository;
import com.example.backend.learning.repository.UserStatsRepository;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class StatsService {

	private final UserStatsRepository statsRepository;
	private final LessonSessionRepository sessions;
	private final HeartService hearts;
	private final GameConfigService config;
	private final ContentApi content;
	private final UserDirectory userDirectory;
	private final LearningMapper mapper;
	private final Clock clock;

	/**
	 * Hàng user_stats đã khoá. Hàng này luôn được tạo lúc đăng ký; nếu thiếu (dữ
	 * liệu cũ) thì tạo luôn — thiếu nó thì người dùng đăng nhập được mà không có tim.
	 */
	UserStats lockedStats(long userId) {
		return statsRepository.findForUpdate(userId).orElseGet(() -> create(userId));
	}

	UserStats create(long userId) {
		return statsRepository.saveAndFlush(new UserStats(userId, clock.instant(), config.defaultDailyGoal()));
	}

	/** "Hôm nay" theo lịch của người học: 23:30 ngày 5/9 ở Việt Nam vẫn là 5/9 dù UTC đã sang 6/9. */
	LocalDate today(CurrentUser user) {
		return LocalDate.now(clock.withZone(user.zone()));
	}

	/** Mọi thứ sticky header cần: cờ, tim, XP, streak, mục tiêu ngày. */
	@Transactional
	public HeaderStats header(CurrentUser user) {
		UserStats stats = lockedStats(user.id());
		hearts.applyRegen(stats);
		userDirectory.markActive(user.id());

		HeaderCourse course = user.currentCourseId() == null ? null
				: content.findCourse(user.currentCourseId())
						.map(c -> new HeaderCourse(c.id(), c.title(), c.flag()))
						.orElse(null);

		LocalDate today = today(user);
		boolean activeToday = today.equals(stats.getLastActivityDate());
		// today_xp chỉ được reset khi chốt bài ngày mới. Hôm nay chưa học bài nào thì
		// cột đó vẫn giữ số của hôm trước — không được hiển thị.
		int todayXp = activeToday ? stats.getTodayXp() : 0;

		return new HeaderStats(
				new HeaderUser(user.username(), user.displayName(), user.avatarUrl(), user.timezone()),
				course,
				hearts.state(stats),
				new XpState(stats.getTotalXp(), stats.getLevel(), todayXp, stats.getDailyXpGoal(),
						todayXp >= stats.getDailyXpGoal()),
				new StreakState(stats.getCurrentStreak(), stats.getLongestStreak(),
						stats.getLastActivityDate() == null ? null : stats.getLastActivityDate().toString(),
						activeToday));
	}

	@Transactional
	public Totals totals(long userId) {
		return mapper.toTotals(lockedStats(userId));
	}

	@Transactional
	public int updateDailyGoal(long userId, int goal) {
		UserStats stats = lockedStats(userId);
		stats.setDailyXpGoal(goal);
		return goal;
	}

	/** Lịch sử học gần đây. */
	@Transactional(readOnly = true)
	public List<HistoryItem> history(long userId, int limit) {
		List<LessonSession> rows = sessions.findByUserIdOrderByStartedAtDesc(userId, Limit.of(limit));
		Map<Integer, LessonInfo> lessons = content.lessonsByIds(
				rows.stream().map(LessonSession::getLessonId).filter(Objects::nonNull).distinct().toList());

		return rows.stream().map(s -> {
			LessonInfo lesson = s.getLessonId() == null ? null : lessons.get(s.getLessonId());
			String title = s.getMode() == SessionMode.PRACTICE ? "Luyen tap"
					: lesson != null ? lesson.displayTitle() : "Bai ?";
			return new HistoryItem(s.getId(), s.getMode().code(), s.getState().code(), title,
					lesson == null ? null : lesson.unitTitle(), s.getTotalExercises(), s.getCorrectCount(),
					s.getWrongCount(), s.getXpEarned(), Math.round(s.getDurationMs() / 1000.0),
					mapper.isoInstant(s.getStartedAt()), mapper.isoInstant(s.getCompletedAt()));
		}).toList();
	}
}
