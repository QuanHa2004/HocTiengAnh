import { requireEditor } from "@/lib/auth";
import { query, queryOne, transaction, type Row } from "@/lib/db";
import { ApiError, ok, parseBody, parseId, route } from "@/lib/http";
import { setLessonExercisesSchema } from "@/lib/adminValidation";
import {
  assertFound,
  bumpCourseVersion,
  syncLessonExerciseCount,
} from "@/lib/adminContent";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ lessonId: string }> };

/**
 * PUT /api/admin/lessons/:id/exercises — đặt lại TOÀN BỘ danh sách câu hỏi.
 *
 * Cố ý dùng PUT "thay cả danh sách" thay vì attach/detach/reorder riêng lẻ:
 * `lesson_exercises` có PRIMARY KEY (lesson_id, position), nên chỉ cần kéo thả
 * đổi chỗ hai câu là đã đụng khoá chính giữa chừng. Xoá sạch rồi chèn lại theo
 * thứ tự mới, gói trong một transaction, vừa ngắn vừa không có trạng thái dở dang.
 *
 * Một câu hỏi có thể nằm trong nhiều bài (kho dùng chung), nhưng KHÔNG được lặp
 * hai lần trong cùng một bài — UNIQUE (lesson_id, exercise_id) chặn việc đó, và
 * ta kiểm tra trước để báo lỗi cho ra lỗi thay vì trả về lỗi SQL.
 */
export const PUT = route(async (request: Request, { params }: Params) => {
  await requireEditor();
  const lessonId = parseId((await params).lessonId, "lessonId");
  const { exerciseIds } = await parseBody(request, setLessonExercisesSchema);

  const lesson = assertFound(
    await queryOne<Row & { id: number; course_id: number }>(
      `SELECT id, course_id FROM lessons WHERE id = ?`,
      [lessonId],
    ),
    "bai hoc",
  );

  if (new Set(exerciseIds).size !== exerciseIds.length) {
    throw ApiError.badRequest("Mot cau hoi khong the xuat hien hai lan trong cung mot bai");
  }

  if (exerciseIds.length > 0) {
    // Câu hỏi phải thuộc đúng khoá học này. Gắn nhầm câu của khoá khác thì bài
    // luyện tập (vốn lọc theo course_id) sẽ bỏ sót nó một cách khó hiểu.
    const placeholders = exerciseIds.map(() => "?").join(",");
    const valid = await query<Row & { id: number }>(
      `SELECT id FROM exercises WHERE id IN (${placeholders}) AND course_id = ?`,
      [...exerciseIds, lesson.course_id],
    );
    if (valid.length !== exerciseIds.length) {
      throw ApiError.badRequest("Co cau hoi khong ton tai hoac khong thuoc khoa hoc nay");
    }
  }

  await transaction(async (conn) => {
    await conn.query(`DELETE FROM lesson_exercises WHERE lesson_id = ?`, [lessonId]);

    for (const [i, exerciseId] of exerciseIds.entries()) {
      await conn.query(
        `INSERT INTO lesson_exercises (lesson_id, position, exercise_id, is_required)
         VALUES (?,?,?,1)`,
        [lessonId, i + 1, exerciseId],
      );
    }

    await syncLessonExerciseCount(conn, lessonId);
    await bumpCourseVersion(conn, lesson.course_id);
  });

  return ok({ count: exerciseIds.length });
});
