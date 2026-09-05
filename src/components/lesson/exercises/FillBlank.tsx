"use client";

import { useState } from "react";
import { Mascot } from "@/components/Mascot";
import type { ClientAnswer, ClientExercise } from "@/types/api";

type FillBlankExercise = Extract<ClientExercise, { type: "fill_blank" }>;

/**
 * Điền từ vào chỗ trống.
 *
 * Chỗ trống trong câu được thay bằng chính từ đang chọn, nên người học đọc được
 * cả câu hoàn chỉnh trước khi bấm kiểm tra — đúng cách người ta kiểm tra ngữ
 * pháp trong đầu.
 *
 * Việc dọn trạng thái khi sang câu mới do cha lo bằng `key` (xem LessonRunner).
 */
export function FillBlank({
  exercise,
  disabled,
  onChange,
}: {
  exercise: FillBlankExercise;
  disabled: boolean;
  onChange: (answer: ClientAnswer | null) => void;
}) {
  const [picked, setPicked] = useState<number | null>(null);

  function pick(id: number) {
    setPicked(id);
    onChange({ optionIds: [id] });
  }

  const pickedLabel = exercise.choices.find((c) => c.id === picked)?.label;
  const [before, after] = (exercise.promptText ?? "___").split("___");

  return (
    <div>
      <p className="mb-6 text-xl font-extrabold text-ink">{exercise.instruction}</p>

      <div className="mb-6 flex items-start gap-3">
        <Mascot mood="think" size={72} className="hidden shrink-0 sm:block" />
        <div className="rounded-2xl rounded-bl-sm border-2 border-line bg-surface px-4 py-4">
          <p className="text-lg font-extrabold leading-relaxed text-ink">
            {before}
            <span
              className={[
                "mx-1 inline-block min-w-20 rounded-lg border-b-3 px-2 text-center",
                pickedLabel
                  ? "border-info bg-info-soft text-info-ink"
                  : "border-line-strong text-transparent",
              ].join(" ")}
            >
              {pickedLabel ?? "____"}
            </span>
            {after}
          </p>
          {exercise.promptTranslation && (
            <p className="mt-2 text-sm font-semibold text-ink-muted">
              {exercise.promptTranslation}
            </p>
          )}
        </div>
      </div>

      <ul className="flex flex-col gap-3">
        {exercise.choices.map((choice) => {
          const selected = picked === choice.id;
          return (
            <li key={choice.id}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => pick(choice.id)}
                aria-pressed={selected}
                className={[
                  "flex w-full items-center gap-3 rounded-2xl border-2 border-b-4 px-4 py-3 text-left transition-colors",
                  selected
                    ? "border-info bg-info-soft text-info-ink"
                    : "border-line-strong bg-surface text-ink hover:bg-surface-alt",
                  "disabled:opacity-70",
                ].join(" ")}
              >
                <span
                  className={[
                    "grid size-7 shrink-0 place-items-center rounded-lg border-2 text-xs font-extrabold",
                    selected ? "border-info bg-info text-white" : "border-line-strong text-ink-faint",
                  ].join(" ")}
                >
                  {selected ? "✓" : ""}
                </span>
                <span className="text-[15px] font-extrabold">{choice.label}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
