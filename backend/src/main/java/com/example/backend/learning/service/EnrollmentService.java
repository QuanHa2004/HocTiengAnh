package com.example.backend.learning.service;

import com.example.backend.content.ContentApi;
import com.example.backend.content.LearnerActivityProbe;
import com.example.backend.identity.CurrentCourseChanged;
import com.example.backend.identity.UserDirectory;
import com.example.backend.identity.UserRegistered;
import com.example.backend.learning.repository.UserCourseRepository;
import com.example.backend.learning.repository.UserLessonProgressRepository;
import com.example.backend.shared.exception.ApiException;
import java.util.Collection;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Ghi danh, và phần việc của module học tập khi module định danh phát sự kiện.
 *
 * Người nghe sự kiện ở đây cố ý là {@code @EventListener} ĐỒNG BỘ, không phải
 * {@code @ApplicationModuleListener} (bất đồng bộ, sau commit) mà Spring Modulith
 * khuyến nghị mặc định: tạo user_stats phải nằm TRONG transaction đăng ký. Chạy sau
 * commit thì sẽ có một khoảng — hoặc một lần lỗi — mà tài khoản tồn tại nhưng
 * không có tim.
 */
@Service
@RequiredArgsConstructor
public class EnrollmentService implements LearnerActivityProbe {

	private final UserCourseRepository userCourses;
	private final UserLessonProgressRepository lessonProgress;
	private final StatsService stats;
	private final ContentApi content;
	private final UserDirectory userDirectory;

	/** Ghi danh (idempotent), mặc định đặt luôn làm khoá đang học. */
	@Transactional
	public void enroll(long userId, int courseId, boolean setAsCurrent) {
		requirePublished(courseId);
		userCourses.ensureEnrolled(userId, courseId);
		if (setAsCurrent) {
			userDirectory.setCurrentCourse(userId, courseId);
		}
	}

	/** Ghi danh nếu chưa có — lối ghi danh ngầm khi vào thẳng một bài học. */
	@Transactional
	public void ensureEnrolled(long userId, int courseId) {
		userCourses.ensureEnrolled(userId, courseId);
	}

	@EventListener
	void onUserRegistered(UserRegistered event) {
		stats.create(event.userId());
		if (event.courseId() != null) {
			requirePublished(event.courseId());
			userCourses.ensureEnrolled(event.userId(), event.courseId());
		}
	}

	/** Đổi khoá đang học thì ghi danh luôn — tránh "đang học khoá chưa ghi danh". */
	@EventListener
	void onCurrentCourseChanged(CurrentCourseChanged event) {
		requirePublished(event.courseId());
		userCourses.ensureEnrolled(event.userId(), event.courseId());
	}

	@Override
	@Transactional(readOnly = true)
	public long enrollmentCount(int courseId) {
		return userCourses.countByCourseId(courseId);
	}

	@Override
	@Transactional(readOnly = true)
	public long progressCount(Collection<Integer> lessonIds) {
		return lessonIds.isEmpty() ? 0 : lessonProgress.countByLessonIds(lessonIds);
	}

	private void requirePublished(int courseId) {
		if (content.findPublishedCourse(courseId).isEmpty()) {
			throw ApiException.notFound("Khoa hoc khong ton tai");
		}
	}
}
