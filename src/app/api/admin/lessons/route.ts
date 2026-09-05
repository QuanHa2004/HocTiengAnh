import type { ResultSetHeader } from "mysql2";
import { requireEditor } from "@/lib/auth";
import { queryOne, transaction, type Row } from "@/lib/db";
import { ok, parseBody, route } from "@/lib/http";
import { createLessonSchema } from "@/lib/adminValidation";
import {
  assertFound,
  bumpCourseVersion,
  nextPosition,
  syncUnitLessonCount,
} from "@/lib/adminContent";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/lessons — thêm một bài vào cuối phần.
 *
 * `exercise_count` tạm để 1; nó sẽ được đặt lại bằng đúng số câu gắn vào bài
 * khi người soạn lưu danh sách câu hỏi (xem PUT .../exercises). Cột này là
 * LIMIT lúc bắt đầu bài, để 0 thì bài học rỗng.
 */
export const POST = route(async (request: Request) => {
  await requireEditor();
  const input = await parseBody(request, createLessonSchema);

  const unit = assertFound(
    await queryOne<Row & { course_id: number }>(
      `SELECT course_id FROM units WHERE id = ?`,
      [input.unitId],
    ),
    "phan hoc",
  );

  const id = await transaction(async (conn) => {
    const position = await nextPosition(conn, "lessons", "unit_id", input.unitId);

    const [result] = await conn.query<ResultSetHeader>(
      `INSERT INTO lessons
         (course_id, unit_id, position, title, lesson_type, exercise_count, xp_reward, is_published)
       VALUES (?,?,?,?,?,1,?,?)`,
      [
        unit.course_id,
        input.unitId,
        position,
        input.title?.trim() || null,
        input.lessonType ?? "lesson",
        input.xpReward ?? 10,
        input.isPublished ? 1 : 0,
      ],
    );

    await syncUnitLessonCount(conn, input.unitId);
    await bumpCourseVersion(conn, unit.course_id);
    return result.insertId;
  });

  return ok({ id }, 201);
});
