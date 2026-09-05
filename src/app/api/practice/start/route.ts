import { requireUser } from "@/lib/auth";
import { execute, queryOne, type Row } from "@/lib/db";
import { getHeartsState } from "@/lib/hearts";
import { ApiError, ok, parseBody, route } from "@/lib/http";
import { loadOwnedSession } from "@/lib/learning";
import { buildSessionPayload, practicePool } from "@/lib/sessionPayload";
import { startPracticeSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * POST /api/practice/start — bài luyện tập để HỒI TIM.
 *
 * Khác bài học thường ở ba điểm:
 *   - không cần còn tim mới được vào (đây chính là lối thoát khi hết tim)
 *   - trả lời sai không bị trừ tim
 *   - hoàn thành thì được +1 tim và +5 XP (sp_complete_lesson xử lý)
 *
 * Câu hỏi bốc từ những bài user đã hoàn thành, nên bản tối giản không cần bảng
 * SRS. Danh sách được tái tạo bằng hạt giống = session.id nên khôi phục được.
 */
export const POST = route(async (request: Request) => {
  const user = await requireUser();
  const input = await parseBody(request, startPracticeSchema);

  const courseId = input.courseId ?? user.current_course_id;
  if (!courseId) {
    throw ApiError.badRequest("Chua chon khoa hoc");
  }

  const existing = await queryOne<Row & { id: number }>(
    `SELECT id FROM lesson_sessions WHERE idempotency_key = ? AND user_id = ? LIMIT 1`,
    [input.idempotencyKey, user.id],
  );
  if (existing) {
    const session = await loadOwnedSession(existing.id, user.id);
    return ok({
      ...(await buildSessionPayload(session)),
      hearts: await getHeartsState(user.id),
      resumed: true,
    });
  }

  const pool = await practicePool(user.id, courseId);
  if (pool.length === 0) {
    throw ApiError.conflict(
      "Chua co bai nao hoan thanh de on tap. Hay hoc bai dau tien truoc.",
    );
  }

  const total = Math.min(input.exerciseCount ?? 5, pool.length);
  const hearts = await getHeartsState(user.id);

  const result = await execute(
    `INSERT INTO lesson_sessions
       (user_id, course_id, lesson_id, mode, total_exercises, hearts_before, idempotency_key)
     VALUES (?, ?, NULL, 'practice', ?, ?, ?)`,
    [user.id, courseId, total, hearts.hearts, input.idempotencyKey],
  );

  const session = await loadOwnedSession(result.insertId, user.id);
  return ok(
    { ...(await buildSessionPayload(session)), hearts, resumed: false },
    201,
  );
});
