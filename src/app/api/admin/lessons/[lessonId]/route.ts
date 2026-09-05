import { requireEditor } from "@/lib/auth";
import { query, queryOne, transaction, type Row } from "@/lib/db";
import { ApiError, ok, parseBody, parseId, route } from "@/lib/http";
import { updateLessonSchema } from "@/lib/adminValidation";
import {
  assertFound,
  buildUpdate,
  bumpCourseVersion,
  syncUnitLessonCount,
} from "@/lib/adminContent";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ lessonId: string }> };

interface LessonRow extends Row {
  id: number;
  course_id: number;
  unit_id: number;
  position: number;
  title: string | null;
  lesson_type: string;
  xp_reward: number;
  is_published: 0 | 1;
  unit_title: string;
  course_title: string;
}

interface AttachedRow extends Row {
  position: number;
  id: number;
  type: string;
  prompt_text: string | null;
  instruction: string | null;
  difficulty: number;
  is_active: 0 | 1;
}

async function loadLesson(lessonId: number): Promise<LessonRow> {
  return assertFound(
    await queryOne<LessonRow>(
      `SELECT l.id, l.course_id, l.unit_id, l.position, l.title, l.lesson_type,
              l.xp_reward, l.is_published,
              u.title AS unit_title, c.title AS course_title
         FROM lessons l
         JOIN units   u ON u.id = l.unit_id
         JOIN courses c ON c.id = l.course_id
        WHERE l.id = ?`,
      [lessonId],
    ),
    "bai hoc",
  );
}

/** GET /api/admin/lessons/:id — thông tin bài kèm danh sách câu hỏi đã gắn. */
export const GET = route(async (_request: Request, { params }: Params) => {
  await requireEditor();
  const lessonId = parseId((await params).lessonId, "lessonId");
  const lesson = await loadLesson(lessonId);

  const attached = await query<AttachedRow>(
    `SELECT le.position, e.id, e.type, e.prompt_text, e.instruction, e.difficulty, e.is_active
       FROM lesson_exercises le
       JOIN exercises e ON e.id = le.exercise_id
      WHERE le.lesson_id = ?
      ORDER BY le.position`,
    [lessonId],
  );

  return ok({
    lesson: {
      id: lesson.id,
      courseId: lesson.course_id,
      unitId: lesson.unit_id,
      unitTitle: lesson.unit_title,
      courseTitle: lesson.course_title,
      position: lesson.position,
      title: lesson.title,
      lessonType: lesson.lesson_type,
      xpReward: lesson.xp_reward,
      isPublished: lesson.is_published === 1,
    },
    exercises: attached.map((e) => ({
      id: e.id,
      position: e.position,
      type: e.type,
      promptText: e.prompt_text,
      instruction: e.instruction,
      difficulty: e.difficulty,
      isActive: e.is_active === 1,
    })),
  });
});

export const PATCH = route(async (request: Request, { params }: Params) => {
  await requireEditor();
  const lessonId = parseId((await params).lessonId, "lessonId");
  const input = await parseBody(request, updateLessonSchema);
  const lesson = await loadLesson(lessonId);

  const { setSql, params: values } = buildUpdate(input, {
    title: "title",
    lessonType: "lesson_type",
    xpReward: "xp_reward",
    isPublished: "is_published",
    position: "position",
  });

  await transaction(async (conn) => {
    await conn.query(`UPDATE lessons SET ${setSql} WHERE id = ?`, [...values, lessonId]);
    // units.lesson_count chỉ đếm bài ĐÃ xuất bản, nên đổi is_published là phải
    // đếm lại — quên bước này thì cây bài học vẽ thiếu hoặc thừa node.
    await syncUnitLessonCount(conn, lesson.unit_id);
    await bumpCourseVersion(conn, lesson.course_id);
  });

  return ok({ updated: true });
});

export const DELETE = route(async (_request: Request, { params }: Params) => {
  await requireEditor();
  const lessonId = parseId((await params).lessonId, "lessonId");
  const lesson = await loadLesson(lessonId);

  const progress = await queryOne<Row & { total: number }>(
    `SELECT COUNT(*) AS total FROM user_lesson_progress WHERE lesson_id = ?`,
    [lessonId],
  );
  if (Number(progress?.total ?? 0) > 0) {
    throw ApiError.conflict("Da co hoc vien lam bai nay. Hay bo xuat ban thay vi xoa.");
  }

  await transaction(async (conn) => {
    // Chỉ xoá bài và các dòng lesson_exercises (CASCADE). Bản thân câu hỏi vẫn
    // nằm trong kho dùng chung — có thể đang được bài khác dùng.
    await conn.query(`DELETE FROM lessons WHERE id = ?`, [lessonId]);
    await syncUnitLessonCount(conn, lesson.unit_id);
    await bumpCourseVersion(conn, lesson.course_id);
  });

  return ok({ deleted: true });
});
