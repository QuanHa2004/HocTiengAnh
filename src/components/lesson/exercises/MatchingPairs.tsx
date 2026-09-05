"use client";

import { useState } from "react";
import { SpeakButton } from "@/components/lesson/SpeakButton";
import type { ClientAnswer, ClientExercise } from "@/types/api";

type MatchingExercise = Extract<ClientExercise, { type: "matching_pairs" }>;

/**
 * Nối cặp từ.
 *
 * Bấm một ô bên trái rồi một ô bên phải để tạo cặp; cả hai ô cùng đổi màu và
 * mang chung một số thứ tự. Bấm lại vào ô đã ghép để tháo cặp.
 *
 * Khác Duolingo ở một điểm có chủ đích: không báo đúng/sai ngay từng cặp. Muốn
 * làm vậy thì client phải biết đáp án, mà payload gửi xuống đã bỏ `pair_key`
 * đi rồi. Cả bảng được chấm một lần khi bấm "Kiểm tra".
 */
export function MatchingPairs({
  exercise,
  disabled,
  onChange,
}: {
  exercise: MatchingExercise;
  disabled: boolean;
  onChange: (answer: ClientAnswer | null) => void;
}) {
  const [pairs, setPairs] = useState<[number, number][]>([]);
  const [pendingLeft, setPendingLeft] = useState<number | null>(null);

  // Đáp án chỉ sẵn sàng khi đã nối đủ số cặp
  function update(next: [number, number][]) {
    setPairs(next);
    onChange(next.length === exercise.left.length ? { pairs: next } : null);
  }

  const pairIndexOf = (id: number, side: 0 | 1) => pairs.findIndex((p) => p[side] === id);

  function tapLeft(id: number) {
    if (disabled) return;
    const existing = pairIndexOf(id, 0);
    if (existing >= 0) {
      update(pairs.filter((_, i) => i !== existing));
      return;
    }
    setPendingLeft(pendingLeft === id ? null : id);
  }

  function tapRight(id: number) {
    if (disabled) return;
    const existing = pairIndexOf(id, 1);
    if (existing >= 0) {
      update(pairs.filter((_, i) => i !== existing));
      return;
    }
    if (pendingLeft == null) return;
    update([...pairs, [pendingLeft, id]]);
    setPendingLeft(null);
  }

  const cell = (matched: number, selected: boolean) =>
    [
      "relative flex w-full items-center gap-2 rounded-2xl border-2 border-b-4 px-3 py-3 text-left text-[15px] font-bold transition-colors",
      matched >= 0
        ? "border-info bg-info-soft text-info-ink"
        : selected
          ? "border-info bg-surface text-ink ring-2 ring-info/30"
          : "border-line-strong bg-surface text-ink hover:bg-surface-alt",
      "disabled:opacity-60",
    ].join(" ");

  const badge = (index: number) =>
    index < 0 ? null : (
      <span className="absolute -top-2 -left-2 grid size-5 place-items-center rounded-full bg-info text-[11px] font-extrabold text-white">
        {index + 1}
      </span>
    );

  return (
    <div>
      <p className="mb-6 text-xl font-extrabold text-ink">{exercise.instruction}</p>

      <div className="grid grid-cols-2 gap-3">
        <ul className="flex flex-col gap-3">
          {exercise.left.map((item) => {
            const matched = pairIndexOf(item.id, 0);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => tapLeft(item.id)}
                  className={cell(matched, pendingLeft === item.id)}
                >
                  {badge(matched)}
                  <SpeakButton text={item.label} size="sm" />
                  <span className="truncate">{item.label}</span>
                </button>
              </li>
            );
          })}
        </ul>

        <ul className="flex flex-col gap-3">
          {exercise.right.map((item) => {
            const matched = pairIndexOf(item.id, 1);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => tapRight(item.id)}
                  className={cell(matched, false)}
                >
                  {badge(matched)}
                  <span className="truncate">{item.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <p className="mt-4 text-center text-sm font-bold text-ink-muted">
        Đã nối {pairs.length}/{exercise.left.length} cặp
      </p>
    </div>
  );
}
