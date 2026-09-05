import { requireEditor } from "@/lib/auth";
import { query, transaction, type Row } from "@/lib/db";
import { ok, parseBody, route } from "@/lib/http";
import { exerciseSchema } from "@/lib/adminValidation";
import { bumpCourseVersion, writeExercise } from "@/lib/adminContent";

export const dynamic = "force-dynamic";

interface ExerciseListRow extends Row {
  id: number;
  type: string;
  prompt_text: string | null;
  instruction: string | null;
  difficulty: number;
  is_active: 0 | 1;
  stat_attempts: number;
  stat_correct: number;
  used_in: number;
}

/**
 * GET /api/admin/exercises — kho câu hỏi của một khoá, có lọc và tìm kiếm.
 *
 * Tham số: courseId (bắt buộc), type, q (tìm trong đề bài), unusedOnly=1.
 *
 * `used_in` cho biết câu hỏi đang nằm trong bao nhiêu bài. Đây là con số người
 * soạn cần nhất: câu có used_in = 0 là câu đã soạn nhưng quên gắn vào bài nào,
 * và câu có used_in > 1 thì sửa nó sẽ ảnh hưởng nhiều bài cùng lúc.
 */
export const GET = route(async (request: Request) => {
  await requireEditor();

  const url = new URL(request.url);
  const courseId = Number(url.searchParams.get("courseId"));
  const type = url.searchParams.get("type");
  const q = url.searchParams.get("q")?.trim();
  const unusedOnly = url.searchParams.get("unusedOnly") === "1";

  const where: string[] = ["e.course_id = ?"];
  const params: unknown[] = [Number.isInteger(courseId) && courseId > 0 ? courseId : 0];

  if (type) {
    where.push("e.type = ?");
    params.push(type);
  }
  if (q) {
    where.push("(e.prompt_text LIKE ? OR e.correct_answer LIKE ?)");
    params.push(`%${q}%`, `%${q}%`);
  }
  if (unusedOnly) {
    where.push("NOT EXISTS (SELECT 1 FROM lesson_exercises le WHERE le.exercise_id = e.id)");
  }

  const rows = await query<ExerciseListRow>(
    `SELECT e.id, e.type, e.prompt_text, e.instruction, e.difficulty, e.is_active,
            e.stat_attempts, e.stat_correct,
            (SELECT COUNT(*) FROM lesson_exercises le WHERE le.exercise_id = e.id) AS used_in
       FROM exercises e
      WHERE ${where.join(" AND ")}
      ORDER BY e.id DESC
      LIMIT 300`,
    params,
  );

  return ok({
    exercises: rows.map((e) => ({
      id: e.id,
      type: e.type,
      promptText: e.prompt_text,
      instruction: e.instruction,
      difficulty: e.difficulty,
      isActive: e.is_active === 1,
      attempts: Number(e.stat_attempts),
      correct: Number(e.stat_correct),
      usedIn: Number(e.used_in),
    })),
  });
});

/**
 * POST /api/admin/exercises — soạn câu hỏi mới.
 *
 * Câu hỏi được thêm vào KHO của khoá học, chưa thuộc bài nào. Gắn vào bài là
 * bước riêng (PUT /api/admin/lessons/:id/exercises) — đúng với thiết kế bảng
 * `exercises` không có cột lesson_id.
 */
export const POST = route(async (request: Request) => {
  await requireEditor();
  const input = await parseBody(request, exerciseSchema);

  const id = await transaction(async (conn) => {
    const newId = await writeExercise(conn, null, input.courseId, input);
    await bumpCourseVersion(conn, input.courseId);
    return newId;
  });

  return ok({ id }, 201);
});
