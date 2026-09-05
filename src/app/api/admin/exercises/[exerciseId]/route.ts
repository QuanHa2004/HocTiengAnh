import { requireEditor } from "@/lib/auth";
import { query, queryOne, transaction, type Row } from "@/lib/db";
import { ApiError, ok, parseBody, parseId, route } from "@/lib/http";
import { exerciseSchema } from "@/lib/adminValidation";
import {
  assertFound,
  bumpCourseVersion,
  toEditorPayload,
  writeExercise,
} from "@/lib/adminContent";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ exerciseId: string }> };

interface StoredExercise extends Row {
  id: number;
  course_id: number;
  type: "word_bank" | "matching_pairs" | "picture_selection" | "fill_blank";
  prompt_text: string | null;
  prompt_translation: string | null;
  instruction: string | null;
  explanation: string | null;
  difficulty: number;
  is_active: 0 | 1;
}

interface StoredOption extends Row {
  position: number;
  role: string;
  pair_key: string | null;
  label: string | null;
  image_asset_id: number | null;
  is_correct: 0 | 1;
}

async function loadExercise(exerciseId: number): Promise<StoredExercise> {
  return assertFound(
    await queryOne<StoredExercise>(
      `SELECT id, course_id, type, prompt_text, prompt_translation, instruction,
              explanation, difficulty, is_active
         FROM exercises WHERE id = ?`,
      [exerciseId],
    ),
    "cau hoi",
  );
}

/**
 * GET /api/admin/exercises/:id — nội dung câu hỏi ở dạng form soạn bài.
 *
 * Endpoint này TRẢ VỀ ĐÁP ÁN ĐÚNG — ngược hẳn với các endpoint dành cho học
 * viên vốn phải giấu is_correct/pair_key đi (xem src/lib/exercises.ts). Đó là
 * lý do nó nằm dưới /api/admin và đi qua requireEditor().
 */
export const GET = route(async (_request: Request, { params }: Params) => {
  await requireEditor();
  const exerciseId = parseId((await params).exerciseId, "exerciseId");
  const exercise = await loadExercise(exerciseId);

  const options = await query<StoredOption>(
    `SELECT position, role, pair_key, label, image_asset_id, is_correct
       FROM exercise_options WHERE exercise_id = ? ORDER BY position`,
    [exerciseId],
  );

  const usedIn = await query<Row & { lesson_id: number; lesson_title: string | null; position: number }>(
    `SELECT le.lesson_id, l.title AS lesson_title, l.position
       FROM lesson_exercises le
       JOIN lessons l ON l.id = le.lesson_id
      WHERE le.exercise_id = ?
      ORDER BY le.lesson_id`,
    [exerciseId],
  );

  return ok({
    exercise: toEditorPayload(exercise, options),
    usedIn: usedIn.map((u) => ({
      lessonId: u.lesson_id,
      title: u.lesson_title ?? `Bài ${u.position}`,
    })),
  });
});

/**
 * PUT /api/admin/exercises/:id — ghi đè toàn bộ nội dung câu hỏi.
 *
 * Dùng PUT chứ không PATCH: đổi dạng bài (ví dụ word_bank sang fill_blank) thì
 * toàn bộ option cũ không còn ý nghĩa, nên gửi lên một payload hoàn chỉnh là
 * cách duy nhất diễn đạt đúng ý định.
 */
export const PUT = route(async (request: Request, { params }: Params) => {
  await requireEditor();
  const exerciseId = parseId((await params).exerciseId, "exerciseId");
  const input = await parseBody(request, exerciseSchema);
  const existing = await loadExercise(exerciseId);

  if (input.courseId !== existing.course_id) {
    throw ApiError.badRequest("Khong the chuyen cau hoi sang khoa hoc khac");
  }

  await transaction(async (conn) => {
    await writeExercise(conn, exerciseId, existing.course_id, input);
    await bumpCourseVersion(conn, existing.course_id);
  });

  return ok({ updated: true });
});

/**
 * DELETE /api/admin/exercises/:id — chỉ xoá được câu chưa gắn vào bài nào.
 *
 * Nếu còn bài đang dùng thì gỡ khỏi bài trước. Bắt gỡ thủ công là cố ý: xoá
 * ngầm một câu đang nằm trong bài sẽ làm bài đó ngắn đi mà người soạn không hay.
 * Muốn ngừng dùng mà vẫn giữ lịch sử thì đặt isActive = false.
 */
export const DELETE = route(async (_request: Request, { params }: Params) => {
  await requireEditor();
  const exerciseId = parseId((await params).exerciseId, "exerciseId");
  const exercise = await loadExercise(exerciseId);

  const used = await queryOne<Row & { total: number }>(
    `SELECT COUNT(*) AS total FROM lesson_exercises WHERE exercise_id = ?`,
    [exerciseId],
  );
  if (Number(used?.total ?? 0) > 0) {
    throw ApiError.conflict(
      "Cau hoi dang duoc dung trong bai hoc. Hay go khoi bai truoc khi xoa.",
    );
  }

  await transaction(async (conn) => {
    await conn.query(`DELETE FROM exercises WHERE id = ?`, [exerciseId]);
    await bumpCourseVersion(conn, exercise.course_id);
  });

  return ok({ deleted: true });
});
