import { useState, type FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { StatusPill, TYPE_LABELS, TypeBadge } from "@/components/admin/ui";
import { PageError, PageLoader } from "@/components/PageState";
import { useApiData } from "@/lib/useApiData";

interface ExerciseListResponse {
  course: { id: number; title: string } | null;
  exercises: Array<{
    id: number;
    type: string;
    promptText: string | null;
    instruction: string | null;
    difficulty: number;
    isActive: boolean;
    usedIn: number;
  }>;
}

/**
 * Kho câu hỏi của một khoá học.
 *
 * Bộ lọc nằm trên query string chứ không trong state: người soạn lưu lại được
 * đường dẫn của một bộ lọc hay dùng, và nút Back của trình duyệt quay về đúng bộ
 * lọc trước.
 */
export function ExerciseBankPage() {
  const courseId = Number(useParams().courseId);
  const [params, setParams] = useSearchParams();
  const type = params.get("type") ?? "";
  const q = params.get("q") ?? "";
  const unused = params.get("unused") === "1";
  const [search, setSearch] = useState(q);

  const query = new URLSearchParams({ courseId: String(courseId) });
  if (type && type in TYPE_LABELS) query.set("type", type);
  if (q.trim()) query.set("q", q.trim());
  if (unused) query.set("unusedOnly", "1");

  const { data, error } = useApiData<ExerciseListResponse>(courseId > 0 ? `/api/admin/exercises?${query}` : null);

  if (error) return <PageError message={error.message} backTo="/admin" backLabel="Về danh sách khoá" />;
  if (!data) return <PageLoader />;
  if (!data.course) return <PageError message="Khoá học không tồn tại" backTo="/admin" backLabel="Về danh sách khoá" />;

  const base = `/admin/courses/${courseId}/exercises`;
  const tabs = [
    { label: "Tất cả", to: base, active: !type && !unused },
    ...Object.keys(TYPE_LABELS).map((t) => ({ label: TYPE_LABELS[t], to: `${base}?type=${t}`, active: type === t })),
    { label: "Chưa dùng", to: `${base}?unused=1`, active: unused },
  ];

  function submit(event: FormEvent) {
    event.preventDefault();
    setParams(search.trim() ? { q: search.trim() } : {});
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Link to={`/admin/courses/${courseId}`} className="text-sm font-extrabold text-info hover:underline">
          ← {data.course.title}
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-extrabold text-ink">Kho câu hỏi</h1>
        <Link
          to={`${base}/new`}
          className="ml-auto rounded-2xl border-b-4 border-primary-dark bg-primary px-5 py-2.5 text-sm font-extrabold uppercase tracking-wide text-white transition-[filter] hover:brightness-105"
        >
          + Soạn câu hỏi
        </Link>
      </div>

      {/* Bộ lọc */}
      <div className="flex flex-wrap gap-1.5">
        {tabs.map((tab) => (
          <Link
            key={tab.to}
            to={tab.to}
            className={[
              "rounded-full border-2 px-3 py-1 text-xs font-extrabold uppercase tracking-wide transition-colors",
              tab.active ? "border-info bg-info-soft text-info-ink" : "border-line text-ink-muted hover:bg-surface-alt",
            ].join(" ")}
          >
            {tab.label}
          </Link>
        ))}
      </div>

      <form onSubmit={submit} className="flex gap-2">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm trong đề bài hoặc đáp án…"
          className="w-full rounded-xl border-2 border-line bg-surface px-3 py-2 text-sm font-semibold text-ink outline-none focus:border-info"
        />
        <button
          type="submit"
          className="rounded-xl border-2 border-line-strong px-4 text-xs font-extrabold uppercase tracking-wide text-ink-muted hover:bg-surface-alt"
        >
          Tìm
        </button>
      </form>

      <p className="text-sm font-bold text-ink-muted">{data.exercises.length} câu hỏi</p>

      <ul className="space-y-2">
        {data.exercises.map((e) => (
          <li key={e.id}>
            <Link
              to={`/admin/exercises/${e.id}`}
              className="flex flex-wrap items-center gap-2 rounded-2xl border-2 border-line bg-surface px-4 py-3 transition-colors hover:border-info hover:bg-info-soft/30"
            >
              <TypeBadge type={e.type} />
              <span className="min-w-0 flex-1 truncate font-bold text-ink">
                {e.promptText || e.instruction || `Câu #${e.id}`}
              </span>

              {!e.isActive && <StatusPill published={false} label="Đã tắt" />}

              <span className={["text-xs font-bold", e.usedIn === 0 ? "text-streak-ink" : "text-ink-faint"].join(" ")}>
                {e.usedIn === 0 ? "chưa dùng" : `dùng ở ${e.usedIn} bài`}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      {data.exercises.length === 0 && (
        <p className="rounded-2xl border-2 border-dashed border-line px-4 py-8 text-center text-sm font-bold text-ink-faint">
          Không có câu hỏi nào khớp bộ lọc.
        </p>
      )}
    </div>
  );
}
