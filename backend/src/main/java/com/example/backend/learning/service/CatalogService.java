package com.example.backend.learning.service;

import com.example.backend.content.ContentApi;
import com.example.backend.content.ContentModels.CourseInfo;
import com.example.backend.content.ContentModels.LessonInfo;
import com.example.backend.content.ContentModels.PathNode;
import com.example.backend.content.ContentModels.UnitInfo;
import com.example.backend.identity.CurrentUser;
import com.example.backend.learning.dto.CatalogDtos.CourseCard;
import com.example.backend.learning.dto.CatalogDtos.LessonNode;
import com.example.backend.learning.dto.CatalogDtos.LessonSummary;
import com.example.backend.learning.dto.CatalogDtos.PathCourse;
import com.example.backend.learning.dto.CatalogDtos.PathResponse;
import com.example.backend.learning.dto.CatalogDtos.SectionNode;
import com.example.backend.learning.dto.CatalogDtos.UnitDetail;
import com.example.backend.learning.dto.CatalogDtos.UnitLesson;
import com.example.backend.learning.dto.CatalogDtos.UnitNode;
import com.example.backend.learning.dto.CatalogDtos.UnitResponse;
import com.example.backend.learning.entity.UserCourse;
import com.example.backend.learning.entity.UserLessonProgress;
import com.example.backend.learning.entity.UserUnitProgress;
import com.example.backend.learning.repository.UserCourseRepository;
import com.example.backend.learning.repository.UserLessonProgressRepository;
import com.example.backend.learning.repository.UserUnitProgressRepository;
import com.example.backend.shared.exception.ApiException;
import com.example.backend.shared.exception.ErrorCode;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Khoá học, cây bài học và chi tiết phần — nhìn từ phía một người học cụ thể. */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CatalogService {

	private final ContentApi content;
	private final UserCourseRepository userCourses;
	private final UserLessonProgressRepository lessonProgress;
	private final UserUnitProgressRepository unitProgress;

	/** Khoá đã xuất bản, kèm tình trạng ghi danh nếu đã đăng nhập — màn chọn khoá chỉ cần một request. */
	public List<CourseCard> courses(CurrentUser user) {
		Map<Integer, UserCourse> enrolled = user == null ? Map.of()
				: userCourses.findByUserId(user.id()).stream()
						.collect(Collectors.toMap(uc -> uc.getId().getCourseId(), Function.identity()));
		Integer current = user == null ? null : user.currentCourseId();

		return content.publishedCourses().stream().map(c -> {
			UserCourse uc = enrolled.get(c.id());
			return new CourseCard(c.id(), c.slug(), c.title(), c.description(), c.contentVersion(), c.flag(),
					c.fromFlag(), c.learningLanguage(), uc != null, uc == null ? 0 : uc.getXpInCourse(),
					uc == null ? 0 : uc.getLessonsCompleted(), c.totalLessons(), Objects.equals(current, c.id()));
		}).toList();
	}

	/**
	 * Cây chặng -> phần -> bài kèm trạng thái từng node.
	 *
	 * Trạng thái node được SUY RA chứ không lưu: đi một lượt theo path_index, node
	 * completed giữ nguyên, node chưa xong ĐẦU TIÊN là active, mọi node sau đó là
	 * locked. Vì vậy luôn có đúng một node active.
	 */
	public PathResponse path(long userId, int courseId) {
		CourseInfo course = content.findPublishedCourse(courseId)
				.orElseThrow(() -> ApiException.notFound("Khoa hoc khong ton tai"));

		List<PathNode> nodes = content.learningPath(courseId);
		Map<Integer, UserLessonProgress> progress = progressOf(userId,
				nodes.stream().map(PathNode::lessonId).toList());
		Map<Integer, UserUnitProgress> units = unitProgress.findByUserId(userId).stream()
				.collect(Collectors.toMap(p -> p.getId().getUnitId(), Function.identity()));

		Map<Integer, String> statuses = new HashMap<>();
		Integer currentLessonId = null;
		for (PathNode node : nodes) {
			UserLessonProgress p = progress.get(node.lessonId());
			if (p != null && p.isCompleted()) {
				statuses.put(node.lessonId(), "completed");
			} else if (currentLessonId == null) {
				statuses.put(node.lessonId(), "active");
				currentLessonId = node.lessonId();
			} else {
				statuses.put(node.lessonId(), "locked");
			}
		}

		Map<Integer, SectionBuilder> sections = new LinkedHashMap<>();
		for (PathNode node : nodes) {
			SectionBuilder section = sections.computeIfAbsent(node.sectionId(), id -> new SectionBuilder(node));
			UnitBuilder unit = section.units.computeIfAbsent(node.unitId(),
					id -> new UnitBuilder(node, units.get(node.unitId())));
			UserLessonProgress p = progress.get(node.lessonId());
			unit.lessons.add(new LessonNode(node.lessonId(), node.lessonPosition(),
					node.lessonTitle() != null ? node.lessonTitle() : "Bai " + node.lessonPosition(),
					node.lessonType(), node.xpReward(), statuses.get(node.lessonId()),
					p == null ? 0 : p.getBestAccuracy(), p == null ? 0 : p.getTimesCompleted()));
		}

		return new PathResponse(new PathCourse(course.id(), course.title(), course.flag(), course.contentVersion()),
				currentLessonId, sections.values().stream().map(SectionBuilder::build).toList());
	}

	/**
	 * BẮT BUỘC kiểm tra ở server: giao diện có vẽ ổ khoá xám thì client vẫn gọi
	 * thẳng API với lessonId bất kỳ được. Không chặn ở đây là mở toàn bộ khoá học.
	 * Node thứ n mở khi node thứ n-1 đã hoàn thành; node đầu tiên luôn mở.
	 */
	public void assertUnlocked(long userId, int lessonId) {
		var position = content.pathPosition(lessonId)
				.orElseThrow(() -> ApiException.notFound("Bai hoc chua duoc xuat ban"));
		if (position.pathIndex() <= 1) {
			return;
		}
		boolean previousDone = content.lessonAtPathIndex(position.courseId(), position.pathIndex() - 1)
				.flatMap(prev -> lessonProgress.findById(new UserLessonProgress.Id(userId, prev)))
				.map(UserLessonProgress::isCompleted)
				.orElse(false);
		if (!previousDone) {
			throw new ApiException(HttpStatus.FORBIDDEN, ErrorCode.LESSON_LOCKED, "Ban can hoan thanh bai truoc do");
		}
	}

	/** Chi tiết một phần (popup khi bấm header phần). */
	public UnitResponse unit(long userId, int unitId) {
		UnitInfo unit = content.findPublishedUnit(unitId).orElseThrow(() -> ApiException.notFound("Unit khong ton tai"));
		UserUnitProgress up = unitProgress.findById(new UserUnitProgress.Id(userId, unitId)).orElse(null);
		List<LessonInfo> lessons = content.publishedLessonsOfUnit(unitId);
		Map<Integer, UserLessonProgress> progress = progressOf(userId, lessons.stream().map(LessonInfo::id).toList());

		return new UnitResponse(
				new UnitDetail(unit.id(), unit.courseId(), unit.title(), unit.description(), unit.colorHex(),
						unit.sectionTitle(), unit.lessonCount(), up == null ? 0 : up.getLessonsCompleted(),
						up != null && up.isCompleted()),
				lessons.stream().map(l -> {
					UserLessonProgress p = progress.get(l.id());
					return new UnitLesson(l.id(), l.position(), l.displayTitle(), l.lessonType(), l.xpReward(),
							l.exerciseCount(), p != null && p.isCompleted(), p == null ? 0 : p.getBestAccuracy(),
							p == null ? 0 : p.getTimesCompleted());
				}).toList());
	}

	/** Tên bài cho màn làm bài. */
	public LessonSummary lesson(int lessonId) {
		LessonInfo lesson = content.findPlayableLesson(lessonId)
				.orElseThrow(() -> ApiException.notFound("Bai hoc khong ton tai"));
		return new LessonSummary(lesson.id(), lesson.courseId(),
				lesson.title() != null ? lesson.title() : "Bài " + lesson.position(), lesson.unitTitle(),
				lesson.lessonType());
	}

	private Map<Integer, UserLessonProgress> progressOf(long userId, List<Integer> lessonIds) {
		if (lessonIds.isEmpty()) {
			return Map.of();
		}
		return lessonProgress.findByUserAndLessons(userId, lessonIds).stream()
				.collect(Collectors.toMap(p -> p.getId().getLessonId(), Function.identity()));
	}

	private static final class SectionBuilder {
		final PathNode head;
		final Map<Integer, UnitBuilder> units = new LinkedHashMap<>();

		SectionBuilder(PathNode head) {
			this.head = head;
		}

		SectionNode build() {
			return new SectionNode(head.sectionId(), head.sectionPosition(), head.sectionTitle(), null,
					head.sectionColor(), units.values().stream().map(UnitBuilder::build).toList());
		}
	}

	private static final class UnitBuilder {
		final PathNode head;
		final UserUnitProgress progress;
		final List<LessonNode> lessons = new ArrayList<>();

		UnitBuilder(PathNode head, UserUnitProgress progress) {
			this.head = head;
			this.progress = progress;
		}

		UnitNode build() {
			return new UnitNode(head.unitId(), head.unitPosition(), head.unitTitle(), head.unitDescription(),
					head.unitColor(), head.lessonCount(), progress == null ? 0 : progress.getLessonsCompleted(),
					progress != null && progress.isCompleted(), List.copyOf(lessons));
		}
	}
}
