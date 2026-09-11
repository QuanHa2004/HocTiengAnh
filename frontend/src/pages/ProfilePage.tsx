import type { ReactNode } from "react";
import { BookIcon, FlameIcon, StarIcon, TrophyIcon } from "@/components/Icons";
import { GoalPicker } from "@/components/GoalPicker";
import { Mascot } from "@/components/Mascot";
import { PageError, PageLoader } from "@/components/PageState";
import { useCurrentUser } from "@/lib/session";
import { useShell } from "@/lib/shell";
import { useApiData } from "@/lib/useApiData";
import { useTitle } from "@/lib/useTitle";

interface SummaryResponse {
  totals: {
    totalLessons: number;
    totalExercises: number;
    totalCorrect: number;
    totalTimeSeconds: number;
    perfectLessons: number;
    longestStreak: number;
  };
}

interface HistoryResponse {
  sessions: Array<{
    id: number;
    mode: string;
    state: string;
    title: string;
    xpEarned: number;
    correctCount: number;
    totalExercises: number;
    startedAt: string;
  }>;
}

function StatCard({
  icon,
  label,
  value,
  tone,
}: {
  icon: ReactNode;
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

export function ProfilePage() {
  useTitle("Hồ sơ · Học Tiếng Anh");
  const user = useCurrentUser();
  const { stats } = useShell();
  const summary = useApiData<SummaryResponse>("/api/me/summary");
  const history = useApiData<HistoryResponse>("/api/me/history?limit=8");

  const failure = summary.error ?? history.error;
  if (failure) return <PageError message={failure.message} />;
  if (!stats || !summary.data || !history.data) return <PageLoader />;

  const totals = summary.data.totals;
  const accuracy =
    totals.totalExercises > 0 ? Math.round((100 * totals.totalCorrect) / totals.totalExercises) : 0;
  const minutes = Math.round(totals.totalTimeSeconds / 60);
  const dateFormat = new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: user.timezone,
  });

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
        <h2 className="mb-3 text-sm font-extrabold uppercase tracking-widest text-ink-faint">Thống kê</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard icon={<StarIcon width={26} height={26} />} label="Tổng XP" value={String(stats.xp.total)} tone="xp" />
          <StatCard
            icon={<FlameIcon width={26} height={26} />}
            label="Chuỗi dài nhất"
            value={String(totals.longestStreak)}
            tone="streak"
          />
          <StatCard icon={<TrophyIcon width={26} height={26} />} label="Độ chính xác" value={`${accuracy}%`} tone="info" />
          <StatCard
            icon={<BookIcon width={26} height={26} />}
            label="Bài đã học"
            value={String(totals.totalLessons)}
            tone="primary"
          />
        </div>
        <p className="mt-3 text-sm font-bold text-ink-muted">
          Đã học tổng cộng {minutes} phút · {totals.perfectLessons} bài hoàn hảo
        </p>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-extrabold uppercase tracking-widest text-ink-faint">Mục tiêu mỗi ngày</h2>
        <GoalPicker current={stats.xp.dailyGoal} />
      </section>

      <section>
        <h2 className="mb-3 text-sm font-extrabold uppercase tracking-widest text-ink-faint">Hoạt động gần đây</h2>
        {history.data.sessions.length === 0 ? (
          <p className="rounded-2xl border-2 border-line bg-surface p-5 text-center font-bold text-ink-muted">
            Chưa có buổi học nào. Bắt đầu bài đầu tiên nhé!
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {history.data.sessions.map((row) => (
              <li
                key={row.id}
                className="flex items-center justify-between gap-3 rounded-2xl border-2 border-line bg-surface px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold text-ink">
                    {row.mode === "practice" ? "Luyện tập" : row.title}
                  </p>
                  <p className="text-xs font-bold text-ink-faint">
                    {row.correctCount}/{row.totalExercises} câu · {dateFormat.format(new Date(row.startedAt))}
                  </p>
                </div>
                <span
                  className={[
                    "shrink-0 rounded-lg px-2 py-1 text-xs font-extrabold",
                    row.state === "completed" ? "bg-xp-soft text-xp-ink" : "bg-surface-alt text-ink-faint",
                  ].join(" ")}
                >
                  {row.state === "completed" ? `+${row.xpEarned} XP` : "Bỏ dở"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
