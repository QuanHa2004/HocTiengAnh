import { requireUser } from "@/lib/auth";
import { queryOne, type Row } from "@/lib/db";
import { ok, route } from "@/lib/http";
import { loadOwnedSession } from "@/lib/learning";
import { buildSessionPayload } from "@/lib/sessionPayload";

export const dynamic = "force-dynamic";

/**
 * GET /api/sessions/active — phiên đang dở gần nhất, nếu có.
 * Dùng index idx_sess_user_active (user_id, state) nên không phải quét lịch sử.
 */
export const GET = route(async () => {
  const user = await requireUser();

  const row = await queryOne<Row & { id: number }>(
    `SELECT id FROM lesson_sessions
      WHERE user_id = ? AND state = 'active'
      ORDER BY id DESC LIMIT 1`,
    [user.id],
  );

  if (!row) return ok({ session: null, exercises: [], answeredExerciseIds: [] });

  const session = await loadOwnedSession(row.id, user.id);
  return ok(await buildSessionPayload(session));
});
