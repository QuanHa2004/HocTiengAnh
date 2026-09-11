import { Link, useParams } from "react-router";
import { ExerciseEditor, type MediaOption } from "@/components/admin/ExerciseEditor";
import { PageError, PageLoader } from "@/components/PageState";
import { useApiData } from "@/lib/useApiData";
import type { CourseTreeData } from "@/types/admin";

export function NewExercisePage() {
  const courseId = Number(useParams().courseId);
  const course = useApiData<CourseTreeData>(courseId > 0 ? `/api/admin/courses/${courseId}` : null);
  const media = useApiData<{ media: MediaOption[] }>("/api/admin/media");

  const failure = course.error ?? media.error;
  if (failure) return <PageError message={failure.message} backTo="/admin" backLabel="Về danh sách khoá" />;
  if (!course.data || !media.data) return <PageLoader />;

  const backHref = `/admin/courses/${courseId}/exercises`;

  return (
    <div className="space-y-5">
      <Link to={backHref} className="text-sm font-extrabold text-info hover:underline">
        ← Kho câu hỏi
      </Link>

      <div>
        <h1 className="text-2xl font-extrabold text-ink">Soạn câu hỏi</h1>
        <p className="mt-1 text-sm font-bold text-ink-muted">
          Câu hỏi được thêm vào kho của <b>{course.data.course.title}</b>. Gắn vào bài học ở bước sau.
        </p>
      </div>

      <ExerciseEditor courseId={courseId} media={media.data.media} backHref={backHref} />
    </div>
  );
}
