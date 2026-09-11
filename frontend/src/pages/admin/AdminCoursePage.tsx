import { Link, useParams } from "react-router";
import { CourseTree } from "@/components/admin/CourseTree";
import { PageError, PageLoader } from "@/components/PageState";
import { useApiData } from "@/lib/useApiData";
import type { CourseTreeData } from "@/types/admin";

export function AdminCoursePage() {
  const courseId = Number(useParams().courseId);
  const { data, error } = useApiData<CourseTreeData>(
    Number.isInteger(courseId) && courseId > 0 ? `/api/admin/courses/${courseId}` : null,
  );

  if (error || !(courseId > 0)) {
    return <PageError message={error?.message ?? "Khoá học không tồn tại"} backTo="/admin" backLabel="Về danh sách khoá" />;
  }
  if (!data) return <PageLoader />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Link to="/admin" className="text-sm font-extrabold text-info hover:underline">
          ← Khoá học
        </Link>
        <Link
          to={`/admin/courses/${courseId}/exercises`}
          className="ml-auto rounded-xl border-2 border-line-strong px-3 py-1.5 text-xs font-extrabold uppercase tracking-wide text-ink-muted transition-colors hover:bg-surface-alt"
        >
          Kho câu hỏi
        </Link>
      </div>

      <CourseTree key={courseId} initial={data} />
    </div>
  );
}
