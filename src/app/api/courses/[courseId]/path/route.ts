import { requireUser } from "@/lib/auth";
import { queryOne, type Row } from "@/lib/db";
import { ApiError, ok, parseId, route } from "@/lib/http";
import { buildLearningPath } from "@/lib/learning";

export const dynamic = "force-dynamic";

interface CourseRow extends Row {
  id: number;
  title: string;
  content_version: number;
  flag_emoji: string | null;
}

/**
 * GET /api/courses/:courseId/path — dữ liệu dựng cây bài học ở màn /learn.
 *
 * Trả về cấu trúc lồng section -> unit -> lesson kèm trạng thái từng node
 * (completed / active / locked) và node đang mở để nút "TIEP TUC" nhảy tới.
 * `contentVersion` dùng làm cache key phía client.
 */
export const GET = route(
  async (_request: Request, ctx: { params: Promise<{ courseId: string }> }) => {
    const user = await requireUser();
    const { courseId: raw } = await ctx.params;
    const courseId = parseId(raw, "courseId");

    const course = await queryOne<CourseRow>(
      `SELECT c.id, c.title, c.content_version, l.flag_emoji
         FROM courses c
         JOIN languages l ON l.id = c.learning_language_id
        WHERE c.id = ? AND c.status = 'published'
        LIMIT 1`,
      [courseId],
    );
    if (!course) throw ApiError.notFound("Khoa hoc khong ton tai");

    const sections = await buildLearningPath(user.id, courseId);

    const currentLesson = sections
      .flatMap((s) => s.units)
      .flatMap((u) => u.lessons)
      .find((l) => l.status === "active");

    return ok({
      course: {
        id: course.id,
        title: course.title,
        flag: course.flag_emoji,
        contentVersion: course.content_version,
      },
      currentLessonId: currentLesson?.lessonId ?? null,
      sections,
    });
  },
);
