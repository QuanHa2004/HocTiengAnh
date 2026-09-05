"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, DangerButton, ErrorBox } from "@/components/admin/ui";
import { api, ApiClientError } from "@/lib/client/api";

/**
 * Xoá vĩnh viễn một câu hỏi.
 *
 * Tách khỏi ExerciseEditor để nút xoá không nằm cạnh nút lưu — hai hành động
 * có hậu quả trái ngược nhau thì không nên đặt cạnh nhau.
 *
 * Server còn chặn thêm một lần nữa nếu câu đang được bài học dùng; ở đây chỉ
 * làm mờ nút đi để người soạn biết trước lý do.
 */
export function ExerciseDangerZone({
  exerciseId,
  usedInCount,
  backHref,
}: {
  exerciseId: number;
  usedInCount: number;
  backHref: string;
}) {
  const router = useRouter();
  const [armed, setArmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function destroy() {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/admin/exercises/${exerciseId}`, { method: "DELETE" });
      router.push(backHref);
      router.refresh();
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "Không xoá được.");
      setBusy(false);
      setArmed(false);
    }
  }

  return (
    <Card className="space-y-3 border-danger-soft">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-extrabold uppercase tracking-wide text-danger-ink">
            Xoá câu hỏi
          </h2>
          <p className="mt-0.5 text-xs font-medium text-ink-muted">
            {usedInCount > 0
              ? "Phải gỡ khỏi tất cả bài học trước khi xoá được."
              : "Không thể hoàn tác."}
          </p>
        </div>

        <DangerButton
          armed={armed}
          onArm={() => setArmed(true)}
          onConfirm={destroy}
          disabled={busy || usedInCount > 0}
        >
          Xoá vĩnh viễn
        </DangerButton>
      </div>

      <ErrorBox message={error} />
    </Card>
  );
}
