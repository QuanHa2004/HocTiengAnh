package com.example.backend.learning.service;

import com.example.backend.content.ContentApi;
import com.example.backend.content.ContentModels.LessonInfo;
import com.example.backend.content.LessonType;
import com.example.backend.identity.CurrentUser;
import com.example.backend.learning.dto.SessionDtos.SessionPayload;
import com.example.backend.learning.dto.SessionDtos.StartPracticeRequest;
import com.example.backend.learning.dto.StatsDtos.HeartsState;
import com.example.backend.learning.entity.LearningEnums.SessionMode;
import com.example.backend.learning.entity.LearningEnums.SessionState;
import com.example.backend.learning.entity.LessonSession;
import com.example.backend.learning.entity.UserStats;
import com.example.backend.learning.repository.LessonSessionRepository;
import com.example.backend.shared.exception.ApiException;
import com.example.backend.shared.exception.ErrorCode;
import java.time.Clock;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Mở, tải lại và bỏ dở phiên học. */
@Service
@RequiredArgsConstructor
public class SessionService {

	/** Kết quả mở phiên: phiên mới (201) hay tiếp tục phiên cũ (200). */
	public record StartResult(SessionPayload payload, boolean created) {
	}

	private final LessonSessionRepository sessions;
	private final ContentApi content;
	private final CatalogService catalog;
	private final EnrollmentService enrollment;
	private final StatsService stats;
	private final HeartService hearts;
	private final SessionPayloadBuilder payloads;
	private final Clock clock;

	/**
	 * Mở một phiên học. Ba lớp kiểm tra ở server, không lớp nào được bỏ vì "giao
	 * diện đã chặn rồi": (1) bài và khoá đã xuất bản, (2) node đã mở khoá, (3) còn tim.
	 */
	@Transactional
	public StartResult startLesson(CurrentUser user, int lessonId, UUID idempotencyKey) {
		LessonInfo lesson = content.findPlayableLesson(lessonId)
				.orElseThrow(() -> ApiException.notFound("Bai hoc khong ton tai"));

		catalog.assertUnlocked(user.id(), lessonId);
		// Vào thẳng đường dẫn một bài của khoá chưa ghi danh vẫn học được — tự ghi danh giúp.
		enrollment.ensureEnrolled(user.id(), lesson.courseId());

		// Gửi lại cùng idempotencyKey thì nhận lại đúng phiên cũ, không mất tiến độ.
		Optional<LessonSession> resumable = sessions.findByIdempotencyKeyAndUserId(idempotencyKey.toString(), user.id())
				.or(() -> sessions.findFirstByUserIdAndLessonIdAndStateOrderByIdDesc(user.id(), lessonId,
						SessionState.ACTIVE));
		if (resumable.isPresent()) {
			return resumed(resumable.get());
		}

		UserStats userStats = stats.lockedStats(user.id());
		hearts.applyRegen(userStats);
		if (userStats.getHearts() <= 0) {
			throw new ApiException(HttpStatus.FORBIDDEN, ErrorCode.NO_HEARTS,
					"Ban da het tim. Lam bai luyen tap de hoi tim.");
		}

		List<Long> exerciseIds = content.lessonExerciseIds(lessonId, lesson.exerciseCount());
		if (exerciseIds.isEmpty()) {
			throw ApiException.conflict("Bai hoc nay chua co cau hoi nao");
		}

		LessonSession session = newSession(user.id(), lesson.courseId(), idempotencyKey, userStats.getHearts());
		session.setLessonId(lessonId);
		session.setMode(lesson.lessonType() == LessonType.UNIT_TEST ? SessionMode.UNIT_TEST : SessionMode.LESSON);
		session.setTotalExercises(exerciseIds.size());
		sessions.saveAndFlush(session);

		return new StartResult(payloads.build(session).with(hearts.state(userStats), false), true);
	}

	/**
	 * Bài luyện tập — LỐI THOÁT khi hết tim. Khác bài thường ở ba điểm: không cần
	 * còn tim mới vào được, sai không bị trừ tim, xong được +1 tim.
	 */
	@Transactional
	public StartResult startPractice(CurrentUser user, StartPracticeRequest input) {
		Integer courseId = input.courseId() != null ? input.courseId() : user.currentCourseId();
		if (courseId == null) {
			throw ApiException.badRequest("Chua chon khoa hoc");
		}

		Optional<LessonSession> existing = sessions.findByIdempotencyKeyAndUserId(input.idempotencyKey().toString(),
				user.id());
		if (existing.isPresent()) {
			return resumed(existing.get());
		}

		List<Long> pool = payloads.practicePool(user.id(), courseId);
		if (pool.isEmpty()) {
			throw ApiException.conflict("Chua co bai nao hoan thanh de on tap. Hay hoc bai dau tien truoc.");
		}

		UserStats userStats = stats.lockedStats(user.id());
		hearts.applyRegen(userStats);

		int count = input.exerciseCount() != null ? input.exerciseCount() : 5;
		LessonSession session = newSession(user.id(), courseId, input.idempotencyKey(), userStats.getHearts());
		session.setMode(SessionMode.PRACTICE);
		session.setTotalExercises(Math.min(count, pool.size()));
		sessions.saveAndFlush(session);

		return new StartResult(payloads.build(session).with(hearts.state(userStats), false), true);
	}

	/** Tải lại toàn bộ phiên (khi refresh trang). */
	@Transactional(readOnly = true)
	public SessionPayload get(CurrentUser user, long sessionId) {
		return payloads.build(owned(user, sessionId));
	}

	/** Phiên đang dở gần nhất, nếu có. */
	@Transactional(readOnly = true)
	public SessionPayload active(CurrentUser user) {
		return sessions.findFirstByUserIdAndStateOrderByIdDesc(user.id(), SessionState.ACTIVE)
				.map(payloads::build)
				.orElse(SessionPayload.empty());
	}

	/**
	 * Người học bấm X thoát bài. Đánh dấu bỏ dở ngay thay vì chờ job dọn đêm, để
	 * lần vào lại không bị hỏi "khôi phục bài đang dở?" một cách vô nghĩa.
	 */
	@Transactional
	public long abandon(CurrentUser user, long sessionId) {
		LessonSession session = sessions.findOwnedForUpdate(sessionId, user.id())
				.orElseThrow(() -> ApiException.notFound("Khong tim thay phien hoc"));
		if (session.isActive()) {
			session.setState(SessionState.ABANDONED);
		}
		return session.getId();
	}

	LessonSession owned(CurrentUser user, long sessionId) {
		return sessions.findByIdAndUserId(sessionId, user.id())
				.orElseThrow(() -> ApiException.notFound("Khong tim thay phien hoc"));
	}

	private StartResult resumed(LessonSession session) {
		HeartsState state = hearts.currentState(session.getUserId());
		return new StartResult(payloads.build(session).with(state, true), false);
	}

	private LessonSession newSession(long userId, int courseId, UUID idempotencyKey, int heartsBefore) {
		LessonSession session = new LessonSession();
		session.setUserId(userId);
		session.setCourseId(courseId);
		session.setIdempotencyKey(idempotencyKey.toString());
		session.setHeartsBefore(heartsBefore);
		session.setStartedAt(clock.instant());
		return session;
	}
}
