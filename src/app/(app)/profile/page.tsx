import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FlameIcon, StarIcon, TrophyIcon, BookIcon } from "@/components/Icons";
import { Mascot } from "@/components/Mascot";
import { GoalPicker } from "@/components/GoalPicker";
import { getCurrentUser } from "@/lib/auth";
import { query, queryOne, type Row } from "@/lib/db";
import { getHeaderStats } from "@/lib/stats";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Hồ sơ · Học Tiếng Anh" };

interface TotalsRow extends Row {
  total_lessons: number;
  total_exercises: number;
  total_correct: number;
  total_time_seconds: number;
  perfect_lessons: number;
  longest_streak: number;
}

interface HistoryRow extends Row {
  id: number;
  mode: string;
  state: string;
  xp_earned: number;
  correct_count: number;
  total_exercises: number;
  started_at: Date;
  lesson_title: string | null;
  lesson_position: number | null;
}

function StatCard({
  icon,
  label,
  value,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  tone: "xp" | "streak" | "info" | "primary";
}) {
  const colors = {
    xp: "border-xp bg-xp-soft text-xp-ink",
    streak: "border-streak bg-streak-soft text-streak-ink",
    info: "border-info bg-info-soft text-info-ink",
    primary: "border-primary bg-primary-soft text-primary-ink",
  }[tone];

  return (
    <div className={`rounded-2xl border-2 ${colors} p-4`}>
      <div className="mb-2">{icon}</div>
      <p className="text-2xl font-extrabold tabular-nums">{value}</p>
      <p className="text-xs font-extrabold uppercase tracking-wide opacity-80">{label}</p>
    </div>
  );
}

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const [stats, totals, history] = await Promise.all([
    getHeaderStats(user),
    queryOne<TotalsRow>(
      `SELECT total_lessons, total_exercises, total_correct, total_time_seconds,
              perfect_lessons, longest_streak
         FROM user_stats WHERE user_id = ? LIMIT 1`,
      [user.id],
    ),
    query<HistoryRow>(
      `SELECT s.id, s.mode, s.state, s.xp_earned, s.correct_count, s.total_exercises,
              s.started_at, l.title AS lesson_title, l.position AS lesson_position
         FROM lesson_sessions s
         LEFT JOIN lessons l ON l.id = s.lesson_id
        WHERE s.user_id = ?
        ORDER BY s.started_at DESC
        LIMIT 8`,
      [user.id],
    ),
  ]);

  const accuracy =
    totals && totals.total_exercises > 0
      ? Math.round((100 * totals.total_correct) / totals.total_exercises)
      : 0;
  const minutes = Math.round((totals?.total_time_seconds ?? 0) / 60);

  return (
    <div className="flex flex-col gap-6">
      <section className="flex items-center gap-4 rounded-3xl border-2 border-line bg-surface p-6">
        <Mascot mood="happy" size={84} />
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-extrabold text-ink">
            {stats.user.displayName ?? stats.user.username}
          </h1>
          <p className="text-sm font-bold text-ink-muted">@{stats.user.username}</p>
          <p className="mt-1 inline-block rounded-lg bg-xp-soft px-2 py-0.5 text-xs font-extrabold text-xp-ink">
            Cấp {stats.xp.level}
          </p>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-extrabold uppercase tracking-widest text-ink-faint">
          Thống kê
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard
            icon={<StarIcon width={26} height={26} />}
            label="Tổng XP"
            value={String(stats.xp.total)}
            tone="xp"
          />
          <StatCard
            icon={<FlameIcon width={26} height={26} />}
            label="Chuỗi dài nhất"
            value={String(totals?.longest_streak ?? 0)}
            tone="streak"
          />
          <StatCard
            icon={<TrophyIcon width={26} height={26} />}
            label="Độ chính xác"
            value={`${accuracy}%`}
            tone="info"
          />
          <StatCard
            icon={<BookIcon width={26} height={26} />}
            label="Bài đã học"
            value={String(totals?.total_lessons ?? 0)}
            tone="primary"
          />
        </div>
        <p className="mt-3 text-sm font-bold text-ink-muted">
          Đã học tổng cộng {minutes} phút · {totals?.perfect_lessons ?? 0} bài hoàn hảo
        </p>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-extrabold uppercase tracking-widest text-ink-faint">
          Mục tiêu mỗi ngày
        </h2>
        <GoalPicker current={stats.xp.dailyGoal} />
      </section>

      <section>
        <h2 className="mb-3 text-sm font-extrabold uppercase tracking-widest text-ink-faint">
          Hoạt động gần đây
        </h2>
        {history.length === 0 ? (
          <p className="rounded-2xl border-2 border-line bg-surface p-5 text-center font-bold text-ink-muted">
            Chưa có buổi học nào. Bắt đầu bài đầu tiên nhé!
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {history.map((row) => (
              <li
                key={row.id}
                className="flex items-center justify-between gap-3 rounded-2xl border-2 border-line bg-surface px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold text-ink">
                    {row.mode === "practice"
                      ? "Luyện tập"
                      : (row.lesson_title ?? `Bài ${row.lesson_position ?? "?"}`)}
                  </p>
                  <p className="text-xs font-bold text-ink-faint">
                    {row.correct_count}/{row.total_exercises} câu ·{" "}
                    {new Intl.DateTimeFormat("vi-VN", {
                      day: "2-digit",
                      month: "2-digit",
                      hour: "2-digit",
                      minute: "2-digit",
                      timeZone: user.timezone,
                    }).format(row.started_at)}
                  </p>
                </div>
                <span
                  className={[
                    "shrink-0 rounded-lg px-2 py-1 text-xs font-extrabold",
                    row.state === "completed"
                      ? "bg-xp-soft text-xp-ink"
                      : "bg-surface-alt text-ink-faint",
                  ].join(" ")}
                >
                  {row.state === "completed" ? `+${row.xp_earned} XP` : "Bỏ dở"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
