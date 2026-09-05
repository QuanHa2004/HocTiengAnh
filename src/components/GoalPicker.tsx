"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client/api";

const OPTIONS = [
  { value: 10, label: "Nhẹ nhàng", detail: "10 XP · ~3 phút" },
  { value: 20, label: "Bình thường", detail: "20 XP · ~6 phút" },
  { value: 30, label: "Nghiêm túc", detail: "30 XP · ~9 phút" },
  { value: 50, label: "Chăm chỉ", detail: "50 XP · ~15 phút" },
];

/** Chọn mục tiêu XP mỗi ngày — ảnh hưởng tới vòng tròn tiến độ ở trang Học. */
export function GoalPicker({ current }: { current: number }) {
  const router = useRouter();
  const [value, setValue] = useState(current);
  const [saving, setSaving] = useState(false);

  async function pick(goal: number) {
    if (goal === value || saving) return;
    const previous = value;
    setValue(goal);
    setSaving(true);
    try {
      await api("/api/me", { method: "PATCH", body: { dailyXpGoal: goal } });
      router.refresh();
    } catch {
      setValue(previous); // lưu hỏng thì trả về lựa chọn cũ
    } finally {
      setSaving(false);
    }
  }

  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {OPTIONS.map((option) => {
        const selected = option.value === value;
        return (
          <li key={option.value}>
            <button
              type="button"
              onClick={() => pick(option.value)}
              disabled={saving}
              aria-pressed={selected}
              className={[
                "flex w-full items-center justify-between rounded-2xl border-2 border-b-4 px-4 py-3 text-left transition-colors",
                selected
                  ? "border-primary bg-primary-soft text-primary-ink"
                  : "border-line-strong bg-surface text-ink hover:bg-surface-alt",
                "disabled:opacity-70",
              ].join(" ")}
            >
              <span>
                <span className="block text-[15px] font-extrabold">{option.label}</span>
                <span className="block text-xs font-bold opacity-75">{option.detail}</span>
              </span>
              <span
                className={[
                  "grid size-6 shrink-0 place-items-center rounded-full border-2 text-xs font-extrabold",
                  selected ? "border-primary bg-primary text-white" : "border-line-strong",
                ].join(" ")}
              >
                {selected ? "✓" : ""}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
