"use client";

import Link from "next/link";
import { FlameIcon, StarIcon, TrophyIcon } from "@/components/Icons";
import { Mascot } from "@/components/Mascot";
import { Button } from "@/components/ui/Button";

export interface CompleteResult {
  xpEarned: number;
  streak: number;
  streakIncreased: boolean;
  level: number;
  levelUp: boolean;
  unitCompleted: boolean;
  accuracy: number;
  perfect: boolean;
  maxCombo: number;
}

function Stat({
  label,
  value,
  tone,
  icon,
}: {
  label: string;
  value: string;
  tone: "xp" | "streak" | "info";
  icon: React.ReactNode;
}) {
  const colors = {
    xp: "border-xp bg-xp-soft text-xp-ink",
    streak: "border-streak bg-streak-soft text-streak-ink",
    info: "border-info bg-info-soft text-info-ink",
  }[tone];

  return (
    <div className={`flex-1 rounded-2xl border-2 ${colors} px-3 py-3 text-center`}>
      <div className="mb-1 flex justify-center">{icon}</div>
      <p className="text-xl font-extrabold tabular-nums">{value}</p>
      <p className="text-[11px] font-extrabold uppercase tracking-wide opacity-80">{label}</p>
    </div>
  );
}

/** Màn hình mừng sau khi hoàn thành bài học. */
export function LessonComplete({ result }: { result: CompleteResult }) {
  return (
    <div className="ht-fade-in flex min-h-dvh flex-col items-center justify-center px-5 py-10 text-center">
      <Mascot mood="cheer" size={132} className="ht-bounce" />

      <h1 className="mt-4 text-3xl font-extrabold text-primary-ink">
        {result.perfect ? "Hoàn hảo!" : "Xong bài rồi!"}
      </h1>
      <p className="mt-1 text-sm font-bold text-ink-muted">
        {result.perfect
          ? "Không sai câu nào — thưởng thêm XP."
          : "Sai vài câu cũng không sao, quan trọng là bạn đã học."}
      </p>

      <div className="mt-7 flex w-full max-w-md gap-3">
        <Stat
          label="Kinh nghiệm"
          value={`+${result.xpEarned}`}
          tone="xp"
          icon={<StarIcon width={26} height={26} />}
        />
        <Stat
          label="Chuỗi ngày"
          value={String(result.streak)}
          tone="streak"
          icon={<FlameIcon width={26} height={26} />}
        />
        <Stat
          label="Chính xác"
          value={`${result.accuracy}%`}
          tone="info"
          icon={<TrophyIcon width={26} height={26} />}
        />
      </div>

      {(result.levelUp || result.unitCompleted || result.streakIncreased) && (
        <ul className="mt-5 flex w-full max-w-md flex-col gap-2">
          {result.levelUp && (
            <li className="rounded-2xl border-2 border-xp bg-xp-soft px-4 py-3 text-sm font-extrabold text-xp-ink">
              🎉 Lên cấp {result.level}!
            </li>
          )}
          {result.unitCompleted && (
            <li className="rounded-2xl border-2 border-primary bg-primary-soft px-4 py-3 text-sm font-extrabold text-primary-ink">
              🏅 Hoàn thành cả phần học!
            </li>
          )}
          {result.streakIncreased && (
            <li className="rounded-2xl border-2 border-streak bg-streak-soft px-4 py-3 text-sm font-extrabold text-streak-ink">
              🔥 Chuỗi {result.streak} ngày — giữ vững nhé!
            </li>
          )}
        </ul>
      )}

      <div className="mt-8 w-full max-w-md">
        <Link href="/learn" className="block">
          <Button size="lg" fullWidth>
            Tiếp tục học
          </Button>
        </Link>
      </div>
    </div>
  );
}
