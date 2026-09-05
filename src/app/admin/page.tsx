import Link from "next/link";
import { CourseCreator } from "@/components/admin/CourseCreator";
import { StatusPill } from "@/components/admin/ui";
import { query, type Row } from "@/lib/db";

export const dynamic = "force-dynamic";

interface CourseRow extends Row {
  id: number;
  title: string;
  slug: string;
  status: "draft" | "published" | "archived";
  section_count: number;
  unit_count: number;
  lesson_count: number;
  exercise_count: number;
  orphan_count: number;
}

interface LanguageRow extends Row {
  id: number;
  native_name: string;
  flag_emoji: string | null;
}

const STATUS_LABEL: Record<string, string> = {
  draft: "Nháp",
  published: "Đã xuất bản",
  archived: "Lưu trữ",
};

export default async function AdminHomePage() {
  // Đọc thẳng database trong Server Component thay vì gọi vòng qua
  // /api/admin/courses — bớt một chặng HTTP. Quyền đã được layout kiểm ở trên.
  const courses = await query<CourseRow>(
    `SELECT c.id, c.title, c.slug, c.status,
            (SELECT COUNT(*) FROM sections  s WHERE s.course_id = c.id) AS section_count,
            (SELECT COUNT(*) FROM units     u WHERE u.course_id = c.id) AS unit_count,
            (SELECT COUNT(*) FROM lessons   l WHERE l.course_id = c.id) AS lesson_count,
            (SELECT COUNT(*) FROM exercises e WHERE e.course_id = c.id) AS exercise_count,
            (SELECT COUNT(*) FROM exercises e
              WHERE e.course_id = c.id
                AND NOT EXISTS (SELECT 1 FROM lesson_exercises le
                                 WHERE le.exercise_id = e.id))          AS orphan_count
       FROM courses c
      ORDER BY c.position, c.id`,
  );

  const languages = await query<LanguageRow>(
    `SELECT id, native_name, flag_emoji FROM languages WHERE is_active = 1 ORDER BY id`,
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-ink">Khoá học</h1>
        <p className="mt-1 text-sm font-bold text-ink-muted">
          Chọn một khoá để sửa cây bài học, hoặc tạo khoá mới.
        </p>
      </div>

      <ul className="space-y-3">
        {courses.map((c) => (
          <li key={c.id}>
            <Link
              href={`/admin/courses/${c.id}`}
              className="block rounded-2xl border-2 border-line bg-surface p-4 transition-colors hover:border-info hover:bg-info-soft/30"
            >
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-extrabold text-ink">{c.title}</h2>
                <StatusPill
                  published={c.status === "published"}
                  label={STATUS_LABEL[c.status]}
                />
                <code className="ml-auto text-xs font-bold text-ink-faint">{c.slug}</code>
              </div>

              <p className="mt-2 text-sm font-bold text-ink-muted">
                {c.section_count} chặng · {c.unit_count} phần · {c.lesson_count} bài ·{" "}
                {c.exercise_count} câu hỏi
              </p>

              {/* Câu hỏi đã soạn nhưng chưa gắn vào bài nào là lỗi hay gặp nhất
                  khi soạn nội dung — người học sẽ không bao giờ thấy chúng. */}
              {Number(c.orphan_count) > 0 && (
                <p className="mt-1 text-xs font-bold text-streak-ink">
                  {c.orphan_count} câu chưa được gắn vào bài học nào
                </p>
              )}
            </Link>
          </li>
        ))}
      </ul>

      <CourseCreator
        languages={languages.map((l) => ({
          id: l.id,
          name: l.native_name,
          flag: l.flag_emoji,
        }))}
      />
    </div>
  );
}
