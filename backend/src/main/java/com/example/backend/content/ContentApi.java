package com.example.backend.content;

import com.example.backend.content.ContentModels.CatalogCourse;
import com.example.backend.content.ContentModels.CourseInfo;
import com.example.backend.content.ContentModels.ExerciseRecord;
import com.example.backend.content.ContentModels.LessonInfo;
import com.example.backend.content.ContentModels.PathNode;
import com.example.backend.content.ContentModels.PathPosition;
import com.example.backend.content.ContentModels.UnitInfo;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/** Mặt chỉ-đọc của module nội dung, dành cho module học tập. */
public interface ContentApi {

	/** Khoá học đã xuất bản, đúng thứ tự hiển thị. */
	List<CatalogCourse> publishedCourses();

	/** Khoá học ở mọi trạng thái (header vẫn hiện tên khoá dù nó vừa bị lưu trữ). */
	Optional<CourseInfo> findCourse(int courseId);

	default Optional<CourseInfo> findPublishedCourse(int courseId) {
		return findCourse(courseId).filter(CourseInfo::published);
	}

	/** Cây bài học đã xuất bản của một khoá, sắp theo pathIndex. */
	List<PathNode> learningPath(int courseId);

	Optional<PathPosition> pathPosition(int lessonId);

	Optional<Integer> lessonAtPathIndex(int courseId, int pathIndex);

	Optional<LessonInfo> findLesson(int lessonId);

	/** Bài đã xuất bản VÀ thuộc khoá đã xuất bản — điều kiện để được vào học. */
	Optional<LessonInfo> findPlayableLesson(int lessonId);

	Map<Integer, LessonInfo> lessonsByIds(Collection<Integer> lessonIds);

	Optional<UnitInfo> findPublishedUnit(int unitId);

	List<LessonInfo> publishedLessonsOfUnit(int unitId);

	/** Câu hỏi đang bật của một bài, theo thứ tự trong bài, tối đa {@code limit} câu. */
	List<Long> lessonExerciseIds(int lessonId, int limit);

	boolean lessonContainsExercise(int lessonId, long exerciseId);

	/** Mọi câu đang bật thuộc các bài cho trước của một khoá — kho câu cho bài luyện tập. */
	List<Long> activeExerciseIdsOfLessons(int courseId, Collection<Integer> lessonIds);

	boolean lessonsContainExercise(Collection<Integer> lessonIds, long exerciseId);

	/** Câu hỏi đang bật kèm lựa chọn và đường dẫn media. Id không có/đã tắt thì bỏ qua. */
	Map<Long, ExerciseRecord> loadActiveExercises(Collection<Long> exerciseIds);
}
