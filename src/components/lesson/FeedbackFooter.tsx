"use client";

import { CheckIcon, CloseIcon } from "@/components/Icons";
import { Button } from "@/components/ui/Button";

export interface Feedback {
  correct: boolean;
  expected: string | null;
  explanation: string | null;
}

/**
 * Thanh phản hồi dính đáy màn hình.
 *
 * Ba trạng thái:
 *   - chưa chọn đáp án : nút "Kiểm tra" xám, không bấm được
 *   - đã chọn          : nút sáng xanh lá
 *   - đã kiểm tra      : cả khung đổi màu xanh (đúng) hoặc đỏ (sai) kèm giải thích
 *
 * Nền khung dùng màu "soft" chứ không phải màu đậm nguyên bản: đỏ đậm toàn
 * chiều ngang màn hình gây cảm giác bị phạt, trong khi mục tiêu chỉ là báo sai.
 */
export function FeedbackFooter({
  feedback,
  canCheck,
  pending,
  isLast,
  onCheck,
  onContinue,
}: {
  feedback: Feedback | null;
  canCheck: boolean;
  pending: boolean;
  isLast: boolean;
  onCheck: () => void;
  onContinue: () => void;
}) {
  const tone = feedback === null ? "neutral" : feedback.correct ? "correct" : "wrong";

  return (
    <footer
      className={[
        "sticky bottom-0 z-20 border-t-2 transition-colors",
        tone === "correct"
          ? "ht-slide-up border-primary bg-primary-soft"
          : tone === "wrong"
            ? "ht-slide-up border-danger bg-danger-soft"
            : "border-line bg-canvas",
      ].join(" ")}
    >
      <div className="mx-auto flex max-w-2xl flex-col gap-3 px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:justify-between">
        {feedback ? (
          <div className="flex min-w-0 items-start gap-3">
            <div
              className={[
                "grid size-10 shrink-0 place-items-center rounded-full text-white",
                feedback.correct ? "bg-primary" : "bg-danger",
              ].join(" ")}
            >
              {feedback.correct ? (
                <CheckIcon width={22} height={22} />
              ) : (
                <CloseIcon width={20} height={20} />
              )}
            </div>

            <div className="min-w-0">
              <p
                className={[
                  "text-lg font-extrabold",
                  feedback.correct ? "text-primary-ink" : "text-danger-ink",
                ].join(" ")}
              >
                {feedback.correct ? "Chính xác!" : "Chưa đúng"}
              </p>

              {!feedback.correct && feedback.expected && (
                <p className="text-sm font-bold text-danger-ink">
                  Đáp án đúng: <span className="font-extrabold">{feedback.expected}</span>
                </p>
              )}
              {!feedback.correct && feedback.explanation && (
                <p className="mt-0.5 text-sm font-semibold text-danger-ink/85">
                  {feedback.explanation}
                </p>
              )}
            </div>
          </div>
        ) : (
          <p className="hidden text-sm font-bold text-ink-faint sm:block">
            Chọn đáp án rồi bấm Kiểm tra
          </p>
        )}

        {feedback ? (
          <Button
            size="lg"
            variant={feedback.correct ? "primary" : "danger"}
            onClick={onContinue}
            disabled={pending}
            className="w-full sm:w-auto sm:min-w-44"
          >
            {isLast && feedback.correct ? "Hoàn thành" : "Tiếp tục"}
          </Button>
        ) : (
          <Button
            size="lg"
            onClick={onCheck}
            disabled={!canCheck || pending}
            className="w-full sm:w-auto sm:min-w-44"
          >
            {pending ? "Đang chấm…" : "Kiểm tra"}
          </Button>
        )}
      </div>
    </footer>
  );
}
