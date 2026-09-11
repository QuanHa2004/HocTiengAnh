package com.example.backend.content;

import java.util.List;

/**
 * Các bản ghi chỉ-đọc mà {@link ContentApi} trả cho module khác.
 *
 * Không bao giờ trả entity JPA ra ngoài module: entity gắn với persistence
 * context, lộ ra ngoài là module khác sửa được nội dung mà không qua quy tắc của
 * module này.
 */
public final class ContentModels {

	private ContentModels() {
	}

	/** Khoá học kèm cờ của ngôn ngữ đang học. */
	public record CourseInfo(int id, String title, String flag, int contentVersion, boolean published) {
	}

	/** Một dòng ở màn chọn khoá học. */
	public record CatalogCourse(
			int id,
			String slug,
			String title,
			String description,
			int contentVersion,
			String flag,
			String fromFlag,
			String learningLanguage,
			int totalLessons) {
	}

	/**
	 * Một node trên cây bài học đã làm phẳng (v_learning_path), đúng thứ tự hiển
	 * thị. pathIndex là thứ tự tuyệt đối trên toàn khoá: "node liền trước" chỉ là
	 * pathIndex - 1.
	 */
	public record PathNode(
			int sectionId,
			int sectionPosition,
			String sectionTitle,
			String sectionColor,
			int unitId,
			int unitPosition,
			String unitTitle,
			String unitDescription,
			String unitColor,
			int lessonCount,
			int lessonId,
			int lessonPosition,
			String lessonTitle,
			LessonType lessonType,
			int xpReward,
			int pathIndex) {
	}

	public record PathPosition(int courseId, int pathIndex) {
	}

	public record LessonInfo(
			int id,
			int courseId,
			int unitId,
			String unitTitle,
			int position,
			String title,
			LessonType lessonType,
			int exerciseCount,
			int xpReward,
			boolean published,
			int unitLessonCount) {

		/** Bài chưa đặt tên thì hiện "Bai {position}". */
		public String displayTitle() {
			return title != null ? title : "Bai " + position;
		}
	}

	public record UnitInfo(
			int id,
			int courseId,
			String title,
			String description,
			String colorHex,
			int lessonCount,
			String sectionTitle) {
	}

	/**
	 * Một câu hỏi ĐẦY ĐỦ, kể cả đáp án. Chỉ dùng ở server (chấm bài); trước khi gửi
	 * xuống trình duyệt phải lọc bỏ mọi thứ tiết lộ đáp án.
	 */
	public record ExerciseRecord(
			long id,
			ExerciseType type,
			String promptText,
			String promptTranslation,
			String instruction,
			String correctAnswer,
			List<String> answerAlternatives,
			GraderType grader,
			String explanation,
			Integer blankIndex,
			String audioUrl,
			String imageUrl,
			List<OptionRecord> options) {
	}

	public record OptionRecord(
			long id,
			int position,
			OptionRole role,
			String pairKey,
			String label,
			String sublabel,
			boolean correct,
			String imageUrl,
			String audioUrl) {
	}
}
