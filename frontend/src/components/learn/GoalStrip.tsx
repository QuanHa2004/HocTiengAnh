import { Link } from "react-router";
import { FlameIcon, DumbbellIcon, HeartIcon } from "@/components/Icons";
import type { HeaderStats } from "@/types/api";

/** Vòng tròn tiến độ mục tiêu XP hằng ngày. */
function GoalRing({ value, goal }: { value: number; goal: number }) {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const ratio = goal === 0 ? 0 : Math.min(1, value / goal);

  return (
    <svg width="64" height="64" viewBox="0 0 64 64" className="shrink-0" aria-hidden>
      <circle cx="32" cy="32" r={radius} fill="none" stroke="var(--line)" strokeWidth="7" />
      <circle
        cx="32"
        cy="32"
        r={radius}
        fill="none"
        stroke="var(--xp)"
        strokeWidth="7"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - ratio)}
        transform="rotate(-90 32 32)"
        style={{ transition: "stroke-dashoffset 600ms ease-out" }}
      />
      <text
        x="32"
        y="37"
        textAnchor="middle"
        className="fill-ink"
        style={{ fontSize: 15, fontWeight: 800 }}
      >
        {Math.round(ratio * 100)}%
      </text>
    </svg>
  );
}

/**
 * Dải thẻ tóm tắt phía trên cây bài học: mục tiêu ngày, chuỗi ngày học, và lối
 * vào bài luyện tập. Khi hết tim, thẻ luyện tập chuyển sang màu đỏ và đổi chữ —
 * đó là lối thoát duy nhất, nên nó phải nổi bật đúng lúc người học cần.
 */
export function GoalStrip({ stats }: { stats: HeaderStats }) {
  const { xp, streak, hearts } = stats;
  const outOfHearts = hearts.hearts === 0;

  return (
    <div className="mb-8 grid gap-3 sm:grid-cols-3">
      <div className="flex items-center gap-3 rounded-2xl border-2 border-line bg-surface p-4">
        <GoalRing value={xp.today} goal={xp.dailyGoal} />
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wide text-ink-faint">
            Mục tiêu hôm nay
          </p>
          <p className="text-lg font-extrabold text-ink">
            {xp.today}
            <span className="text-ink-faint">/{xp.dailyGoal} XP</span>
          </p>
          <p className="truncate text-xs font-bold text-ink-muted">
            {xp.goalMet ? "Đã đạt mục tiêu! 🎉" : `Còn ${xp.dailyGoal - xp.today} XP nữa`}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3 rounded-2xl border-2 border-line bg-surface p-4">
        <div
          className={`grid size-14 shrink-0 place-items-center rounded-2xl ${
            streak.activeToday ? "bg-streak-soft text-streak" : "bg-surface-alt text-ink-faint"
          }`}
        >
          <FlameIcon width={30} height={30} />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wide text-ink-faint">Chuỗi ngày</p>
          <p className="text-lg font-extrabold text-ink">{streak.current} ngày</p>
          <p className="truncate text-xs font-bold text-ink-muted">
            {streak.activeToday ? "Hôm nay đã học rồi" : "Chưa học hôm nay"}
          </p>
        </div>
      </div>

      <Link
        to="/practice"
        className={[
          "flex items-center gap-3 rounded-2xl border-2 p-4 transition-colors",
          outOfHearts
            ? "border-danger bg-danger-soft hover:brightness-[0.98]"
            : "border-line bg-surface hover:bg-surface-alt",
        ].join(" ")}
      >
        <div
          className={`grid size-14 shrink-0 place-items-center rounded-2xl ${
            outOfHearts ? "bg-danger text-white" : "bg-info-soft text-info"
          }`}
        >
          {outOfHearts ? (
            <HeartIcon width={30} height={30} />
          ) : (
            <DumbbellIcon width={30} height={30} />
          )}
        </div>
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wide text-ink-faint">
            {outOfHearts ? "Hết tim rồi" : "Luyện tập"}
          </p>
          <p
            className={`text-lg font-extrabold ${outOfHearts ? "text-danger-ink" : "text-ink"}`}
          >
            {outOfHearts ? "Hồi tim ngay" : "Ôn lại bài cũ"}
          </p>
          <p className="truncate text-xs font-bold text-ink-muted">
            {outOfHearts ? "Làm bài ôn để được +1 tim" : "Không mất tim khi sai"}
          </p>
        </div>
      </Link>
    </div>
  );
}
