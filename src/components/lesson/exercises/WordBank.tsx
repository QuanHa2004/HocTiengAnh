"use client";

import { useState } from "react";
import { Mascot } from "@/components/Mascot";
import type { Chip, ClientAnswer, ClientExercise } from "@/types/api";

type WordBankExercise = Extract<ClientExercise, { type: "word_bank" }>;

/**
 * Xếp từ thành câu.
 *
 * Bấm thẻ ở kho phía dưới để đưa lên dòng trả lời, bấm thẻ trên dòng để trả về
 * kho. Không dùng kéo–thả: trên điện thoại thao tác chạm chính xác hơn nhiều, và
 * cũng dùng được bằng bàn phím.
 *
 * `answer` gửi lên là DÃY id theo đúng thứ tự người dùng xếp — server so với
 * dãy token sắp theo `position` (grader = token_order).
 */
export function WordBank({
  exercise,
  disabled,
  onChange,
}: {
  exercise: WordBankExercise;
  disabled: boolean;
  onChange: (answer: ClientAnswer | null) => void;
}) {
  const [placed, setPlaced] = useState<Chip[]>([]);

  // Mọi thay đổi đi qua đây: cập nhật dòng trả lời và báo đáp án lên cha cùng lúc
  function update(next: Chip[]) {
    setPlaced(next);
    onChange(next.length > 0 ? { optionIds: next.map((c) => c.id) } : null);
  }

  const placedIds = new Set(placed.map((c) => c.id));
  const bank = exercise.chips.filter((c) => !placedIds.has(c.id));

  return (
    <div>
      <div className="mb-6 flex items-start gap-3">
        <Mascot mood="think" size={72} className="hidden shrink-0 sm:block" />
        <div className="rounded-2xl rounded-bl-sm border-2 border-line bg-surface px-4 py-3">
          <p className="text-lg font-extrabold text-ink">{exercise.promptText}</p>
        </div>
      </div>

      {/* Dòng trả lời: hai đường kẻ mờ gợi ý chỗ đặt thẻ */}
      <div className="mb-8 min-h-[112px] border-y-2 border-line py-3">
        <div className="flex min-h-[48px] flex-wrap gap-2">
          {placed.map((chip, index) => (
            <button
              key={chip.id}
              type="button"
              disabled={disabled}
              onClick={() => update(placed.filter((_, i) => i !== index))}
              className="rounded-xl border-2 border-b-4 border-line-strong bg-surface px-3 py-2 text-[15px] font-bold text-ink transition-transform active:translate-y-0.5 disabled:opacity-60"
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {/* Kho thẻ: giữ chỗ trống của thẻ đã dùng để bố cục không nhảy */}
      <div className="flex flex-wrap gap-2">
        {exercise.chips.map((chip) => {
          const used = placedIds.has(chip.id);
          return used ? (
            <span
              key={chip.id}
              aria-hidden
              className="rounded-xl border-2 border-line bg-surface-alt px-3 py-2 text-[15px] font-bold text-transparent"
            >
              {chip.label}
            </span>
          ) : (
            <button
              key={chip.id}
              type="button"
              disabled={disabled}
              onClick={() => update([...placed, chip])}
              className="rounded-xl border-2 border-b-4 border-line-strong bg-surface px-3 py-2 text-[15px] font-bold text-ink transition-transform hover:bg-surface-alt active:translate-y-0.5 active:border-b-2 disabled:opacity-60"
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {bank.length === 0 && placed.length === 0 && (
        <p className="text-sm font-semibold text-ink-muted">Câu hỏi này chưa có thẻ từ.</p>
      )}
    </div>
  );
}
