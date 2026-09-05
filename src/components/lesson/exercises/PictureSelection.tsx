"use client";

import Image from "next/image";
import { useState } from "react";
import { SpeakButton } from "@/components/lesson/SpeakButton";
import type { ClientAnswer, ClientExercise } from "@/types/api";

type PictureExercise = Extract<ClientExercise, { type: "picture_selection" }>;

/**
 * Chọn ảnh đúng — dạng bài dễ nhất, thường đặt ở đầu bài để tạo đà.
 * Lưới 2 cột trên điện thoại, 4 cột trên màn hình rộng.
 *
 * Không có useEffect nào: đáp án được báo lên cha ngay trong handler bấm. Việc
 * dọn trạng thái khi sang câu mới do cha lo bằng `key` (xem LessonRunner).
 */
export function PictureSelection({
  exercise,
  disabled,
  onChange,
}: {
  exercise: PictureExercise;
  disabled: boolean;
  onChange: (answer: ClientAnswer | null) => void;
}) {
  const [picked, setPicked] = useState<number | null>(null);

  function pick(id: number) {
    setPicked(id);
    onChange({ optionIds: [id] });
  }

  return (
    <div>
      <p className="mb-1 text-xl font-extrabold text-ink">{exercise.instruction}</p>
      {exercise.promptText && (
        <p className="mb-6 text-lg font-bold text-ink-muted">{exercise.promptText}</p>
      )}

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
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
                  "flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-b-4 p-3 transition-colors",
                  selected
                    ? "border-info bg-info-soft"
                    : "border-line-strong bg-surface hover:bg-surface-alt",
                  "disabled:opacity-70",
                ].join(" ")}
              >
                {choice.imageUrl ? (
                  <Image
                    src={choice.imageUrl}
                    alt=""
                    width={112}
                    height={112}
                    className="size-20 rounded-xl object-contain sm:size-24"
                    unoptimized
                  />
                ) : (
                  <span className="grid size-20 place-items-center rounded-xl bg-surface-alt text-3xl sm:size-24">
                    ?
                  </span>
                )}
                <span
                  className={`text-[15px] font-extrabold ${selected ? "text-info-ink" : "text-ink"}`}
                >
                  {choice.label}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {exercise.choices.map((choice) => (
          <div
            key={choice.id}
            className="flex items-center gap-1.5 rounded-xl bg-surface-alt px-2 py-1"
          >
            <SpeakButton text={choice.label} size="sm" />
            <span className="text-xs font-bold text-ink-muted">{choice.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
