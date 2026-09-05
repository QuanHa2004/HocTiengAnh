import { requireUser } from "@/lib/auth";
import { callProcedure, queryOne, type Row } from "@/lib/db";
import { localDate } from "@/lib/datetime";
import { getHeartsState } from "@/lib/hearts";
import { ApiError, ok, parseId, route } from "@/lib/http";
import { assertActive, distinctCorrectCount, loadOwnedSession } from "@/lib/learning";

export const dynamic = "force-dynamic";

interface StatsRow extends Row {
  level: number;
  total_xp: number;
  current_streak: number;
  longest_streak: number;
}

/**
 * POST /api/sessions/:sessionId/complete — chốt bài, cộng XP và streak.
 *
 * Mọi thay đổi đi qua sp_complete_lesson: một transaction chạm 5 bảng. Route
 * này chỉ làm ba việc mà stored procedure không làm được:
 *   1. Xác minh user thực sự đã trả lời đúng đủ số câu (chống gọi thẳng API)
 *   2. Tính "hôm nay" theo múi giờ của người học rồi truyền xuống
 *   3. So sánh level trước/sau để biết có màn hình "lên cấp" hay không
 */
export const POST = route(
  async (_request: Request, ctx: { params: Promise<{ sessionId: string }> }) => {
    const user = await requireUser();
    const { sessionId: raw } = await ctx.params;
    const sessionId = parseId(raw, "sessionId");

    const session = await loadOwnedSession(sessionId, user.id);
    assertActive(session);

    const correct = await distinctCorrectCount(sessionId);
    if (correct < session.total_exercises) {
      throw new ApiError(
        400,
        "SESSION_INCOMPLETE",
        `Con ${session.total_exercises - correct} cau chua tra loi dung`,
      );
    }

    const before = await readStats(user.id);
    const unitBefore = await readUnitCompleted(user.id, session.lesson_id);

    const out = await callProcedure<{
      xp: number | null;
      streak: number | null;
      hearts: number | null;
    }>(
      "sp_complete_lesson",
      [sessionId, localDate(user.timezone)],
      ["xp", "streak", "hearts"],
    );

    const after = await readStats(user.id);
    const unitAfter = await readUnitCompleted(user.id, session.lesson_id);

    return ok({
      xpEarned: Number(out.xp ?? 0),
      streak: Number(out.streak ?? 0),
      streakIncreased: after.current_streak > before.current_streak,
      newRecordStreak: after.longest_streak > before.longest_streak,
      level: after.level,
      levelUp: after.level > before.level,
      totalXp: after.total_xp,
      unitCompleted: !unitBefore && unitAfter,
      accuracy:
        session.total_exercises === 0
          ? 0
          : Math.round((100 * correct) / (correct + session.wrong_count)),
      perfect: session.hearts_lost === 0,
      maxCombo: session.max_combo,
      hearts: await getHeartsState(user.id),
    });
  },
);

async function readStats(userId: number): Promise<StatsRow> {
  const row = await queryOne<StatsRow>(
    `SELECT level, total_xp, current_streak, longest_streak
       FROM user_stats WHERE user_id = ? LIMIT 1`,
    [userId],
  );
  if (!row) throw ApiError.notFound("Khong tim thay chi so nguoi dung");
  return row;
}

async function readUnitCompleted(
  userId: number,
  lessonId: number | null,
): Promise<boolean> {
  if (lessonId == null) return false;
  const row = await queryOne<Row & { done: number }>(
    `SELECT COALESCE(uup.is_completed, 0) AS done
       FROM lessons l
       LEFT JOIN user_unit_progress uup
              ON uup.unit_id = l.unit_id AND uup.user_id = ?
      WHERE l.id = ? LIMIT 1`,
    [userId, lessonId],
  );
  return row?.done === 1;
}
