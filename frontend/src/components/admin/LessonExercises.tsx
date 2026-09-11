import { useState } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/Button";
import { Card, ErrorBox, TypeBadge } from "@/components/admin/ui";
import { api, ApiClientError } from "@/lib/client/api";

export interface BankExercise {
  id: number;
  type: string;
  label: string;
  difficulty: number;
  usedIn: number;
}

/**
 * Chọn và sắp thứ tự câu hỏi cho một bài học.
 *
 * Người soạn sửa thoải mái ở client rồi mới bấm Lưu — không tự động gửi sau
 * từng thao tác. Lý do: API là PUT "thay cả danh sách", nên tự lưu sau mỗi lần
 * kéo lên/kéo xuống sẽ tạo ra hàng loạt phiên bản dở dang, và mỗi lần lại tăng
 * content_version của khoá học một cách vô nghĩa.
 */
export function LessonExercises({
  lessonId,
  bank,
  initialIds,
  onSaved,
}: {
  lessonId: number;
  bank: BankExercise[];
  initialIds: number[];
  /** Goi sau khi luu de trang cha nap lai danh sach — `dirty` so voi initialIds moi. */
  onSaved?: (ids: number[]) => void;
}) {
  const [selected, setSelected] = useState<number[]>(initialIds);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [search, setSearch] = useState("");

  const byId = new Map(bank.map((e) => [e.id, e]));
  const dirty =
    selected.length !== initialIds.length || selected.some((id, i) => id !== initialIds[i]);

  const available = bank.filter(
    (e) =>
      !selected.includes(e.id) &&
      (search.trim() === "" || e.label.toLowerCase().includes(search.trim().toLowerCase())),
  );

  const move = (index: number, delta: number) =>
    setSelected((prev) => {
      const next = [...prev];
      const target = index + delta;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await api(`/api/admin/lessons/${lessonId}/exercises`, {
        method: "PUT",
        body: { exerciseIds: selected },
      });
      setSaved(true);
      onSaved?.(selected);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "Không lưu được, thử lại.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* ---------- Câu hỏi trong bài ---------- */}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-extrabold text-ink">Câu hỏi trong bài</h2>
          <span className="text-sm font-bold text-ink-muted">({selected.length})</span>
        </div>

        {selected.length === 0 ? (
          <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm font-bold text-danger-ink">
            Bài chưa có câu hỏi nào. Học viên bấm vào sẽ gặp lỗi — hãy thêm từ kho bên dưới.
          </p>
        ) : (
          <ol className="space-y-1.5">
            {selected.map((id, i) => {
              const exercise = byId.get(id);
              return (
                <li
                  key={id}
                  className="flex flex-wrap items-center gap-2 rounded-xl bg-surface-alt px-3 py-2"
                >
                  <span className="w-6 shrink-0 text-sm font-extrabold text-ink-faint">
                    {i + 1}.
                  </span>

                  {exercise ? (
                    <>
                      <TypeBadge type={exercise.type} />
                      <Link
                        to={`/admin/exercises/${id}`}
                        className="min-w-0 flex-1 truncate font-bold text-info hover:underline"
                      >
                        {exercise.label}
                      </Link>
                    </>
                  ) : (
                    // Câu đã bị tắt (is_active = 0) không nằm trong kho đang nạp,
                    // nhưng vẫn đang gắn vào bài — vẫn phải hiện ra để gỡ được.
                    <span className="min-w-0 flex-1 truncate font-bold text-ink-faint">
                      Câu #{id} (đã tắt)
                    </span>
                  )}

                  <div className="ml-auto flex items-center gap-0.5">
                    <OrderButton label="Lên" disabled={i === 0} onClick={() => move(i, -1)}>
                      ↑
                    </OrderButton>
                    <OrderButton
                      label="Xuống"
                      disabled={i === selected.length - 1}
                      onClick={() => move(i, 1)}
                    >
                      ↓
                    </OrderButton>
                    <button
                      type="button"
                      onClick={() => setSelected((prev) => prev.filter((x) => x !== id))}
                      className="rounded-lg px-2 py-1 text-xs font-extrabold text-ink-faint transition-colors hover:bg-danger-soft hover:text-danger-ink"
                      aria-label={`Gỡ câu ${i + 1} khỏi bài`}
                    >
                      Gỡ
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        <ErrorBox message={error} />

        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={save} disabled={saving || !dirty}>
            {saving ? "Đang lưu…" : "Lưu danh sách"}
          </Button>

          {dirty && !saving && (
            <span className="text-sm font-bold text-streak-ink">Có thay đổi chưa lưu</span>
          )}
          {!dirty && saved && (
            <span className="text-sm font-bold text-primary-ink">Đã lưu</span>
          )}
        </div>
      </Card>

      {/* ---------- Kho câu hỏi ---------- */}
      <Card className="space-y-3">
        <h2 className="text-lg font-extrabold text-ink">Thêm từ kho</h2>

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm câu hỏi…"
          className="w-full rounded-xl border-2 border-line bg-surface px-3 py-2 text-sm font-semibold text-ink outline-none focus:border-info"
        />

        {available.length === 0 ? (
          <p className="text-sm font-bold text-ink-faint">
            {bank.length === 0
              ? "Khoá học chưa có câu hỏi nào. Bấm “Soạn câu mới” ở trên."
              : "Không còn câu nào khớp."}
          </p>
        ) : (
          <ul className="max-h-96 space-y-1.5 overflow-y-auto">
            {available.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-2 rounded-xl px-3 py-2 hover:bg-surface-alt">
                <TypeBadge type={e.type} />
                <span className="min-w-0 flex-1 truncate font-bold text-ink">{e.label}</span>

                {e.usedIn === 0 && (
                  <span className="text-xs font-bold text-streak-ink">chưa dùng</span>
                )}

                <button
                  type="button"
                  onClick={() => setSelected((prev) => [...prev, e.id])}
                  className="rounded-lg bg-info-soft px-2.5 py-1 text-xs font-extrabold uppercase tracking-wide text-info-ink transition-colors hover:brightness-95"
                >
                  Thêm
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function OrderButton({
  children,
  label,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="rounded-lg px-2 py-1 text-sm font-extrabold text-ink-muted transition-colors hover:bg-info-soft hover:text-info-ink disabled:opacity-25"
    >
      {children}
    </button>
  );
}
