"use client";

import { useEffect, useState } from "react";
import { FlameIcon, HeartIcon } from "@/components/Icons";
import type { HeaderStats } from "@/lib/stats";

function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/**
 * Thanh dính trên đỉnh: cờ ngôn ngữ, streak, tim.
 *
 * Bộ đếm ngược hồi tim chạy hoàn toàn ở client từ `secondsToNextHeart` mà server
 * trả về. Không polling — server đã tính sẵn thời điểm hồi, client chỉ đếm lùi;
 * đủ tim thì tự dừng.
 */
export function TopBar({ stats }: { stats: HeaderStats }) {
  // Khởi tạo từ prop; layout gắn `key` theo mốc hồi tim nên component được
  // dựng lại mỗi khi server trả về con số mới — không cần effect đồng bộ.
  const [remaining, setRemaining] = useState(stats.hearts.secondsToNextHeart);

  useEffect(() => {
    if (remaining == null) return;
    const timer = setInterval(() => {
      setRemaining((value) => (value == null || value <= 1 ? null : value - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [remaining]);

  const { hearts, streak, course } = stats;
  const empty = hearts.hearts === 0;

  return (
    <header className="sticky top-0 z-30 -mx-4 mb-6 border-b-2 border-line bg-canvas/95 px-4 py-3 backdrop-blur-sm">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-2xl" title={course?.title ?? ""}>
          <span aria-hidden>{course?.flag ?? "🌐"}</span>
          <span className="hidden text-sm font-extrabold text-ink sm:inline">
            {course?.title ?? "Chưa chọn khoá học"}
          </span>
        </div>

        <div className="flex items-center gap-4">
          {/* Streak: cam khi đã học hôm nay, xám khi chưa — nhắc nhở không lời */}
          <div
            className={`flex items-center gap-1.5 font-extrabold ${
              streak.activeToday ? "text-streak" : "text-ink-faint"
            }`}
            title={
              streak.activeToday
                ? `Chuỗi ${streak.current} ngày — hôm nay đã học`
                : "Học 1 bài hôm nay để giữ chuỗi"
            }
          >
            <FlameIcon width={22} height={22} />
            <span className="text-lg tabular-nums">{streak.current}</span>
          </div>

          <div
            className={`flex items-center gap-1.5 font-extrabold ${
              empty ? "text-ink-faint" : "text-danger"
            }`}
            title={`${hearts.hearts}/${hearts.maxHearts} tim`}
          >
            <HeartIcon width={22} height={22} />
            <span className="text-lg tabular-nums">{hearts.hearts}</span>
            {remaining != null && (
              <span className="ml-0.5 rounded-lg bg-surface-alt px-1.5 py-0.5 text-xs font-bold tabular-nums text-ink-muted">
                {formatCountdown(remaining)}
              </span>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
