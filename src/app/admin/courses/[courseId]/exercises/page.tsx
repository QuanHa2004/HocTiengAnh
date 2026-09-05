import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusPill, TypeBadge, TYPE_LABELS } from "@/components/admin/ui";
import { query, queryOne, type Row } from "@/lib/db";

export const dynamic = "force-dynamic";

interface ExerciseRow extends Row {
  id: number;
  type: string;
  prompt_text: string | null;
  instruction: string | null;
  difficulty: number;
  is_active: 0 | 1;
  used_in: number;
}

/**
 * Kho câu hỏi của một khoá học.
 *
 * Lọc bằng query string chứ không bằng state phía client — nhờ vậy trang này
 * là Server Component thuần, không tải thêm JavaScript nào, và người soạn có
 * thể lưu lại đường dẫn của một bộ lọc hay dùng.
 */
export default async function ExerciseBankPage({
  params,
  searchParams,
}: {
  params: Promise<{ courseId: string }>;
  searchParams: Promise<{ type?: string; q?: string; unused?: string }>;
}) {
  const courseId = Number((await params).courseId);
  if (!Number.isInteger(courseId) || courseId <= 0) notFound();

  const filters = await searchParams;
  const course = await queryOne<Row & { title: string }>(
    `SELECT title FROM courses WHERE id = ?`,
    [courseId],
  );
  if (!course) notFound();

  const where: string[] = ["e.course_id = ?"];
  const values: unknown[] = [courseId];

  if (filters.type && filters.type in TYPE_LABELS) {
    where.push("e.type = ?");
    values.push(filters.type);
  }
  if (filters.q?.trim()) {
    where.push("(e.prompt_text LIKE ? OR e.correct_answer LIKE ?)");
    values.push(`%${filters.q.trim()}%`, `%${filters.q.trim()}%`);
  }
  if (filters.unused === "1") {
    where.push("NOT EXISTS (SELECT 1 FROM lesson_exercises le WHERE le.exercise_id = e.id)");
  }

  const exercises = await query<ExerciseRow>(
    `SELECT e.id, e.type, e.prompt_text, e.instruction, e.difficulty, e.is_active,
            (SELECT COUNT(*) FROM lesson_exercises le WHERE le.exercise_id = e.id) AS used_in
       FROM exercises e
      WHERE ${where.join(" AND ")}
      ORDER BY e.id DESC
      LIMIT 300`,
    values,
  );

  const base = `/admin/courses/${courseId}/exercises`;
  const tabs = [
    { label: "Tất cả", href: base, active: !filters.type && filters.unused !== "1" },
    ...(Object.keys(TYPE_LABELS) as string[]).map((t) => ({
      label: TYPE_LABELS[t],
      href: `${base}?type=${t}`,
      active: filters.type === t,
    })),
    { label: "Chưa dùng", href: `${base}?unused=1`, active: filters.unused === "1" },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href={`/admin/courses/${courseId}`}
          className="text-sm font-extrabold text-info hover:underline"
        >
          ← {course.title}
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-extrabold text-ink">Kho câu hỏi</h1>
        <Link
          href={`${base}/new`}
          className="ml-auto rounded-2xl border-b-4 border-primary-dark bg-primary px-5 py-2.5 text-sm font-extrabold uppercase tracking-wide text-white transition-[filter] hover:brightness-105"
        >
          + Soạn câu hỏi
        </Link>
      </div>

      {/* Bộ lọc */}
      <div className="flex flex-wrap gap-1.5">
        {tabs.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            className={[
              "rounded-full border-2 px-3 py-1 text-xs font-extrabold uppercase tracking-wide transition-colors",
              tab.active
                ? "border-info bg-info-soft text-info-ink"
                : "border-line text-ink-muted hover:bg-surface-alt",
            ].join(" ")}
          >
            {tab.label}
          </Link>
        ))}
      </div>

      <form action={base} className="flex gap-2">
        <input
          type="search"
          name="q"
          defaultValue={filters.q ?? ""}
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

      <p className="text-sm font-bold text-ink-muted">{exercises.length} câu hỏi</p>

      <ul className="space-y-2">
        {exercises.map((e) => (
          <li key={e.id}>
            <Link
              href={`/admin/exercises/${e.id}`}
              className="flex flex-wrap items-center gap-2 rounded-2xl border-2 border-line bg-surface px-4 py-3 transition-colors hover:border-info hover:bg-info-soft/30"
            >
              <TypeBadge type={e.type} />
              <span className="min-w-0 flex-1 truncate font-bold text-ink">
                {e.prompt_text || e.instruction || `Câu #${e.id}`}
              </span>

              {!e.is_active && <StatusPill published={false} label="Đã tắt" />}

              <span
                className={[
                  "text-xs font-bold",
                  e.used_in === 0 ? "text-streak-ink" : "text-ink-faint",
                ].join(" ")}
              >
                {e.used_in === 0 ? "chưa dùng" : `dùng ở ${e.used_in} bài`}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      {exercises.length === 0 && (
        <p className="rounded-2xl border-2 border-dashed border-line px-4 py-8 text-center text-sm font-bold text-ink-faint">
          Không có câu hỏi nào khớp bộ lọc.
        </p>
      )}
    </div>
  );
}
