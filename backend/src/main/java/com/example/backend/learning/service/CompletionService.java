package com.example.backend.learning.service;

import com.example.backend.content.ContentApi;
import com.example.backend.content.ContentModels.LessonInfo;
import com.example.backend.identity.CurrentUser;
import com.example.backend.learning.dto.SessionDtos.CompleteResponse;
import com.example.backend.learning.entity.LearningEnums.ProgressStatus;
import com.example.backend.learning.entity.LearningEnums.SessionMode;
import com.example.backend.learning.entity.LearningEnums.SessionState;
import com.example.backend.learning.entity.LessonSession;
import com.example.backend.learning.entity.UserCourse;
import com.example.backend.learning.entity.UserLessonProgress;
import com.example.backend.learning.entity.UserStats;
import com.example.backend.learning.entity.UserUnitProgress;
import com.example.backend.learning.repository.LessonSessionRepository;
import com.example.backend.learning.repository.SessionAnswerRepository;
import com.example.backend.learning.repository.UserCourseRepository;
import com.example.backend.learning.repository.UserLessonProgressRepository;
import com.example.backend.learning.repository.UserUnitProgressRepository;
import com.example.backend.learning.service.GameConfigService.XpConfig;
import com.example.backend.shared.exception.ApiException;
import com.example.backend.shared.exception.ErrorCode;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Chốt bài: XP, streak, tiến độ — transaction lõi của hệ thống, chạm 5 bảng
 * (lesson_sessions, user_lesson_progress, user_unit_progress, user_courses,
 * user_stats): hoặc trọn vẹn, hoặc không có gì.
 *
 * Chống cộng XP hai lần bằng khoá hàng: phiên được SELECT ... FOR UPDATE trước
 * khi kiểm tra state. Hai tab cùng bấm "hoàn thành", hay mạng retry, thì request
 * thứ hai phải chờ; tới lượt nó thấy state đã là completed và bị từ chối — không
 * đổi gì. Thứ tự khoá (phiên rồi tới user_stats) giống hệt luồng chấm bài, nên hai
 * luồng không thể khoá chéo nhau.
 */
@Service
@RequiredArgsConstructor
public class CompletionService {

	private final LessonSessionRepository sessions;
	private final SessionAnswerRepository answers;
	private final UserLessonProgressRepository lessonProgress;
	private final UserUnitProgressRepository unitProgress;
	private final UserCourseRepository userCourses;
	private final ContentApi content;
	private final StatsService stats;
	private final HeartService hearts;
	private final GameConfigService config;
	private final Clock clock;

	@Transactional
	public CompleteResponse complete(CurrentUser user, long sessionId) {
		LessonSession session = sessions.findOwnedForUpdate(sessionId, user.id())
				.orElseThrow(() -> ApiException.notFound("Khong tim thay phien hoc"));
		AnswerService.assertActive(session);

		// Chống gọi thẳng API để lấy XP: phải thực sự đúng đủ số câu KHÁC NHAU.
		long correct = answers.countDistinctCorrect(sessionId);
		if (correct < session.getTotalExercises()) {
			throw new ApiException(HttpStatus.BAD_REQUEST, ErrorCode.SESSION_INCOMPLETE,
					"Con " + (session.getTotalExercises() - correct) + " cau chua tra loi dung");
		}

		UserStats userStats = stats.lockedStats(user.id());
		int levelBefore = userStats.getLevel();
		int streakBefore = userStats.getCurrentStreak();
		int longestBefore = userStats.getLongestStreak();

		Instant now = clock.instant();
		LocalDate today = stats.today(user);
		XpConfig xpConfig = config.xp();
		boolean perfect = session.getHeartsLost() == 0;
		int accuracy = session.getTotalExercises() == 0 ? 0
				: (int) Math.floor(100.0 * session.getCorrectCount() / session.getTotalExercises());

		/* --- Phần thưởng --------------------------------------------------- */
		int xp;
		LessonInfo lesson = null;
		if (session.getMode() == SessionMode.PRACTICE) {
			// Bài luyện tập: XP thấp, đổi lại được 1 tim.
			xp = xpConfig.practiceXp();
			hearts.restoreOne(userStats);
			session.setHeartsRestored(1);
		} else {
			lesson = content.findLesson(session.getLessonId())
					.orElseThrow(() -> ApiException.notFound("Bai hoc khong ton tai"));
			xp = lesson.xpReward() + (perfect ? xpConfig.perfectBonus() : 0);
		}

		/* --- 1. Chốt phiên -------------------------------------------------- */
		session.setState(SessionState.COMPLETED);
		session.setXpEarned(xp);
		session.setCompletedAt(now);

		/* --- 2. Tiến độ bài, phần, khoá ------------------------------------ */
		boolean unitCompleted = false;
		if (lesson != null) {
			unitCompleted = recordProgress(user.id(), session, lesson, accuracy, perfect, xp, now);
		}

		/* --- 3. Streak — theo lịch của người học ---------------------------- */
		LocalDate last = userStats.getLastActivityDate();
		int streak;
		if (last == null) {
			streak = 1; // ngày học đầu tiên
		} else if (last.equals(today)) {
			streak = userStats.getCurrentStreak(); // hôm nay đã tính rồi
		} else if (last.equals(today.minusDays(1))) {
			streak = userStats.getCurrentStreak() + 1; // học liên tiếp
		} else {
			streak = 1; // đứt chuỗi, đếm lại
		}

		/* --- 4. Chỉ số tổng hợp -------------------------------------------- */
		// today_xp phải tính TRƯỚC khi last_activity_date bị ghi đè: sang ngày mới
		// thì nó tự bắt đầu lại từ số XP của bài này.
		userStats.setTodayXp(today.equals(last) ? userStats.getTodayXp() + xp : xp);
		userStats.setTotalXp(userStats.getTotalXp() + xp);
		int levelByXp = (int) Math.floor(Math.sqrt(userStats.getTotalXp() / (double) xpConfig.levelDivisor())) + 1;
		userStats.setLevel(Math.max(userStats.getLevel(), levelByXp));
		userStats.setTotalLessons(userStats.getTotalLessons() + 1);
		userStats.setTotalExercises(userStats.getTotalExercises() + session.getTotalExercises());
		userStats.setTotalCorrect(userStats.getTotalCorrect() + session.getCorrectCount());
		userStats.setTotalTimeSeconds(userStats.getTotalTimeSeconds() + (int) (session.getDurationMs() / 1000));
		userStats.setPerfectLessons(userStats.getPerfectLessons() + (perfect ? 1 : 0));
		userStats.setCurrentStreak(streak);
		userStats.setLongestStreak(Math.max(userStats.getLongestStreak(), streak));
		if (streak == 1) {
			userStats.setStreakStartDate(today);
		}
		userStats.setLastActivityDate(today);
		hearts.applyRegen(userStats);

		int answered = (int) correct + session.getWrongCount();
		return new CompleteResponse(
				xp,
				streak,
				streak > streakBefore,
				userStats.getLongestStreak() > longestBefore,
				userStats.getLevel(),
				userStats.getLevel() > levelBefore,
				userStats.getTotalXp(),
				unitCompleted,
				answered == 0 ? 0 : (int) Math.round(100.0 * correct / answered),
				perfect,
				session.getMaxCombo(),
				hearts.state(userStats));
	}

	/**
	 * Ghi tiến độ bài/phần/khoá. Chỉ LẦN ĐẦU hoàn thành một bài mới tăng bộ đếm
	 * của phần và khoá — học lại bài cũ không đẩy bộ đếm lên nữa.
	 *
	 * @return true nếu bài này vừa làm phần của nó chuyển sang hoàn thành
	 */
	private boolean recordProgress(long userId, LessonSession session, LessonInfo lesson, int accuracy,
			boolean perfect, int xp, Instant now) {
		UserLessonProgress progress = lessonProgress.findById(new UserLessonProgress.Id(userId, lesson.id()))
				.orElse(null);
		boolean first = progress == null;
		if (first) {
			progress = new UserLessonProgress(userId, lesson.id());
			progress.setFirstCompletedAt(now);
		}
		progress.setStatus(ProgressStatus.COMPLETED);
		progress.setBestAccuracy(Math.max(progress.getBestAccuracy(), accuracy));
		progress.setTimesCompleted(progress.getTimesCompleted() + 1);
		progress.setPerfectCount(progress.getPerfectCount() + (perfect ? 1 : 0));
		progress.setLastCompletedAt(now);
		lessonProgress.save(progress);

		boolean unitCompleted = false;
		if (first) {
			UserUnitProgress unit = unitProgress.findById(new UserUnitProgress.Id(userId, lesson.unitId()))
					.orElseGet(() -> new UserUnitProgress(userId, lesson.unitId()));
			unit.setLessonsCompleted(unit.getLessonsCompleted() + 1);
			if (!unit.isCompleted() && unit.getLessonsCompleted() >= lesson.unitLessonCount()) {
				unit.setCompleted(true);
				unit.setCompletedAt(now);
				unitCompleted = true;
			}
			unitProgress.save(unit);
		}

		userCourses.findById(new UserCourse.Id(userId, session.getCourseId())).ifPresent(course -> {
			course.setXpInCourse(course.getXpInCourse() + xp);
			course.setLessonsCompleted(course.getLessonsCompleted() + (first ? 1 : 0));
			course.setLastStudiedAt(now);
		});
		return unitCompleted;
	}
}
