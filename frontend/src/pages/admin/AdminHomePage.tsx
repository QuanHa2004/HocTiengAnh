import { Link } from "react-router";
import { CourseCreator } from "@/components/admin/CourseCreator";
import { StatusPill } from "@/components/admin/ui";
import { PageError, PageLoader } from "@/components/PageState";
import { useApiData } from "@/lib/useApiData";

interface AdminCoursesResponse {
  courses: Array<{
    id: number;
    title: string;
    slug: string;
    status: "draft" | "published" | "archived";
    sectionCount: number;
    unitCount: number;
    lessonCount: number;
    exerciseCount: number;
    orphanCount: number;
  }>;
  languages: Array<{ id: number; code: string; name: string; flag: string | null }>;
}

const STATUS_LABEL: Record<string, string> = {
  draft: "Nháp",
  published: "Đã xuất bản",
  archived: "Lưu trữ",
};

export function AdminHomePage() {
  const { data, error } = useApiData<AdminCoursesResponse>("/api/admin/courses");

  if (error) return <PageError message={error.message} backTo="/admin" backLabel="Thử lại" />;
  if (!data) return <PageLoader />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-ink">Khoá học</h1>
        <p className="mt-1 text-sm font-bold text-ink-muted">Chọn một khoá để sửa cây bài học, hoặc tạo khoá mới.</p>
      </div>

      <ul className="space-y-3">
        {data.courses.map((c) => (
          <li key={c.id}>
            <Link
              to={`/admin/courses/${c.id}`}
              className="block rounded-2xl border-2 border-line bg-surface p-4 transition-colors hover:border-info hover:bg-info-soft/30"
            >
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-extrabold text-ink">{c.title}</h2>
                <StatusPill published={c.status === "published"} label={STATUS_LABEL[c.status]} />
                <code className="ml-auto text-xs font-bold text-ink-faint">{c.slug}</code>
              </div>

              <p className="mt-2 text-sm font-bold text-ink-muted">
                {c.sectionCount} chặng · {c.unitCount} phần · {c.lessonCount} bài · {c.exerciseCount} câu hỏi
              </p>

              {/* Câu hỏi đã soạn nhưng chưa gắn vào bài nào là lỗi hay gặp nhất khi
                  soạn nội dung — người học sẽ không bao giờ thấy chúng. */}
              {c.orphanCount > 0 && (
                <p className="mt-1 text-xs font-bold text-streak-ink">
                  {c.orphanCount} câu chưa được gắn vào bài học nào
                </p>
              )}
            </Link>
          </li>
        ))}
      </ul>

      <CourseCreator languages={data.languages.map((l) => ({ id: l.id, name: l.name, flag: l.flag }))} />
    </div>
  );
}
