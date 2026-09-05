import { requireUser } from "@/lib/auth";
import { query, type Row } from "@/lib/db";
import { ok, route } from "@/lib/http";

export const dynamic = "force-dynamic";

interface HistoryRow extends Row {
  id: number;
  mode: string;
  state: string;
  lesson_title: string | null;
  lesson_position: number | null;
  unit_title: string | null;
  total_exercises: number;
  correct_count: number;
  wrong_count: number;
  xp_earned: number;
  duration_ms: number;
  started_at: Date;
  completed_at: Date | null;
}

/**
 * GET /api/me/history?limit=20 — lịch sử học gần đây.
 * Dùng index idx_sess_user_time (user_id, started_at DESC) nên đã sắp xếp sẵn.
 */
export const GET = route(async (request: Request) => {
  const user = await requireUser();
  const url = new URL(request.url);
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 20), 1), 50);

  const rows = await query<HistoryRow>(
    `SELECT s.id, s.mode, s.state, s.total_exercises, s.correct_count, s.wrong_count,
            s.xp_earned, s.duration_ms, s.started_at, s.completed_at,
            l.title AS lesson_title, l.position AS lesson_position,
            u.title AS unit_title
       FROM lesson_sessions s
       LEFT JOIN lessons l ON l.id = s.lesson_id
       LEFT JOIN units   u ON u.id = l.unit_id
      WHERE s.user_id = ?
      ORDER BY s.started_at DESC
      LIMIT ?`,
    [user.id, limit],
  );

  return ok({
    sessions: rows.map((r) => ({
      id: r.id,
      mode: r.mode,
      state: r.state,
      title:
        r.mode === "practice"
          ? "Luyen tap"
          : (r.lesson_title ?? `Bai ${r.lesson_position ?? "?"}`),
      unitTitle: r.unit_title,
      totalExercises: r.total_exercises,
      correctCount: r.correct_count,
      wrongCount: r.wrong_count,
      xpEarned: r.xp_earned,
      durationSeconds: Math.round(r.duration_ms / 1000),
      startedAt: r.started_at.toISOString(),
      completedAt: r.completed_at?.toISOString() ?? null,
    })),
  });
});
