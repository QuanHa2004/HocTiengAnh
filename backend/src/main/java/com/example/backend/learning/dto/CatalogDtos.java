package com.example.backend.learning.dto;

import com.example.backend.content.LessonType;
import java.util.List;

/** Danh sách khoá học, cây bài học, chi tiết phần/bài — nhìn từ phía người học. */
public final class CatalogDtos {

	private CatalogDtos() {
	}

	public record CourseCard(
			int id,
			String slug,
			String title,
			String description,
			int contentVersion,
			String flag,
			String fromFlag,
			String learningLanguage,
			boolean enrolled,
			int xpInCourse,
			int lessonsCompleted,
			int totalLessons,
			boolean isCurrent) {
	}

	public record CourseListResponse(List<CourseCard> courses) {
	}

	public record EnrollRequest(Boolean setAsCurrent) {
	}

	public record EnrollResponse(int courseId, boolean enrolled) {
	}

	/* ------------------------------ Cây bài học ----------------------------- */

	public record PathResponse(PathCourse course, Integer currentLessonId, List<SectionNode> sections) {
	}

	public record PathCourse(int id, String title, String flag, int contentVersion) {
	}

	public record SectionNode(int sectionId, int position, String title, String subtitle, String colorHex,
			List<UnitNode> units) {
	}

	public record UnitNode(int unitId, int position, String title, String description, String colorHex,
			int lessonCount, int lessonsCompleted, boolean isCompleted, List<LessonNode> lessons) {
	}

	/** @param status completed / active / locked — suy ra, không lưu trong database */
	public record LessonNode(int lessonId, int position, String title, LessonType lessonType, int xpReward,
			String status, int bestAccuracy, int timesCompleted) {
	}

	/* ------------------------------ Phần / bài ------------------------------ */

	public record UnitResponse(UnitDetail unit, List<UnitLesson> lessons) {
	}

	public record UnitDetail(int id, int courseId, String title, String description, String colorHex,
			String sectionTitle, int lessonCount, int lessonsCompleted, boolean isCompleted) {
	}

	public record UnitLesson(int lessonId, int position, String title, LessonType lessonType, int xpReward,
			int exerciseCount, boolean completed, int bestAccuracy, int timesCompleted) {
	}

	public record LessonResponse(LessonSummary lesson) {
	}

	public record LessonSummary(int id, int courseId, String title, String unitTitle, LessonType lessonType) {
	}
}
