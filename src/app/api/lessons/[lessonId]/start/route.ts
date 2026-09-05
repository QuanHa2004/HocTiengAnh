import type { ResultSetHeader } from "mysql2";
import { requireUser } from "@/lib/auth";
import { execute, query, queryOne, type Row } from "@/lib/db";
import { getHeartsState } from "@/lib/hearts";
import { ApiError, ok, parseBody, parseId, route } from "@/lib/http";
import {
  assertLessonUnlocked,
  ensureEnrolled,
  loadOwnedSession,
  type SessionRow,
} from "@/lib/learning";
import { buildSessionPayload } from "@/lib/sessionPayload";
import { startSessionSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

interface LessonRow extends Row {
  id: number;
  course_id: number;
  unit_id: number;
  lesson_type: "lesson" | "unit_test";
  exercise_count: number;
  xp_reward: number;
}

/**
 * POST /api/lessons/:lessonId/start
 *
 * Mở một phiên học và trả về toàn bộ câu hỏi đã được lọc sạch đáp án.
 *
 * Ba lớp kiểm tra ở server, không lớp nào được bỏ vì giao diện "đã chặn rồi":
 *   1. Bài đã xuất bản và thuộc khoá học đã xuất bản
 *   2. Node đã mở khoá (bài liền trước đã hoàn thành)
 *   3. Còn tim
 */
export const POST = route(
  async (request: Request, ctx: { params: Promise<{ lessonId: string }> }) => {
    const user = await requireUser();
    const { lessonId: raw } = await ctx.params;
    const lessonId = parseId(raw, "lessonId");
    const input = await parseBody(request, startSessionSchema);

    const lesson = await queryOne<LessonRow>(
      `SELECT l.id, l.course_id, l.unit_id, l.lesson_type, l.exercise_count, l.xp_reward
         FROM lessons l
         JOIN courses c ON c.id = l.course_id AND c.status = 'published'
        WHERE l.id = ? AND l.is_published = 1
        LIMIT 1`,
      [lessonId],
    );
    if (!lesson) throw ApiError.notFound("Bai hoc khong ton tai");

    await assertLessonUnlocked(user.id, lessonId);
    await ensureEnrolled(user.id, lesson.course_id);

    // Gửi lại cùng idempotencyKey (mạng chập chờn, bấm hai lần) thì nhận lại
    // đúng phiên cũ thay vì tạo phiên mới và mất tiến độ đã làm.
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

    // Còn phiên đang dở của chính bài này thì tiếp tục, đừng mở phiên chồng lên.
    const inProgress = await queryOne<Row & { id: number }>(
      `SELECT id FROM lesson_sessions
        WHERE user_id = ? AND lesson_id = ? AND state = 'active'
        ORDER BY id DESC LIMIT 1`,
      [user.id, lessonId],
    );
    if (inProgress) {
      const session = await loadOwnedSession(inProgress.id, user.id);
      return ok({
        ...(await buildSessionPayload(session)),
        hearts: await getHeartsState(user.id),
        resumed: true,
      });
    }

    const hearts = await getHeartsState(user.id);
    if (hearts.hearts <= 0) {
      throw new ApiError(
        403,
        "NO_HEARTS",
        "Ban da het tim. Lam bai luyen tap de hoi tim.",
      );
    }

    const exerciseIds = await query<Row & { exercise_id: number }>(
      `SELECT le.exercise_id
         FROM lesson_exercises le
         JOIN exercises e ON e.id = le.exercise_id AND e.is_active = 1
        WHERE le.lesson_id = ?
        ORDER BY le.position
        LIMIT ?`,
      [lessonId, lesson.exercise_count],
    );

    if (exerciseIds.length === 0) {
      throw ApiError.conflict("Bai hoc nay chua co cau hoi nao");
    }

    const result = await execute(
      `INSERT INTO lesson_sessions
         (user_id, course_id, lesson_id, mode, total_exercises, hearts_before, idempotency_key)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        user.id,
        lesson.course_id,
        lessonId,
        lesson.lesson_type === "unit_test" ? "unit_test" : "lesson",
        exerciseIds.length,
        hearts.hearts,
        input.idempotencyKey,
      ],
    ) as ResultSetHeader;

    const session = await loadOwnedSession(result.insertId, user.id);
    return ok(
      {
        ...(await buildSessionPayload(session as SessionRow)),
        hearts,
        resumed: false,
      },
      201,
    );
  },
);
