import Link from "next/link";
import { notFound } from "next/navigation";
import { CourseTree } from "@/components/admin/CourseTree";
import { loadCourseTree } from "@/lib/adminTree";
import { ApiError } from "@/lib/http";

export const dynamic = "force-dynamic";

export default async function AdminCoursePage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const courseId = Number((await params).courseId);
  if (!Number.isInteger(courseId) || courseId <= 0) notFound();

  let initial;
  try {
    initial = await loadCourseTree(courseId);
  } catch (error) {
    // loadCourseTree ném ApiError 404 khi khoá học không tồn tại; đổi thành
    // trang 404 chuẩn của Next thay vì để lỗi tràn ra màn hình đỏ.
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/admin" className="text-sm font-extrabold text-info hover:underline">
          ← Khoá học
        </Link>
        <Link
          href={`/admin/courses/${courseId}/exercises`}
          className="ml-auto rounded-xl border-2 border-line-strong px-3 py-1.5 text-xs font-extrabold uppercase tracking-wide text-ink-muted transition-colors hover:bg-surface-alt"
        >
          Kho câu hỏi
        </Link>
      </div>

      <CourseTree initial={initial} />
    </div>
  );
}
