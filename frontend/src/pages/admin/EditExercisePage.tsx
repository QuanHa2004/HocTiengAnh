import { Fragment } from "react";
import { Link, useParams } from "react-router";
import { ExerciseDangerZone } from "@/components/admin/ExerciseDangerZone";
import { ExerciseEditor, type ExerciseDraft, type MediaOption } from "@/components/admin/ExerciseEditor";
import { PageError, PageLoader } from "@/components/PageState";
import { useApiData } from "@/lib/useApiData";

interface ExerciseDetailResponse {
  exercise: ExerciseDraft & { id: number; courseId: number };
  usedIn: Array<{ lessonId: number; title: string }>;
}

export function EditExercisePage() {
  const exerciseId = Number(useParams().exerciseId);
  const detail = useApiData<ExerciseDetailResponse>(exerciseId > 0 ? `/api/admin/exercises/${exerciseId}` : null);
  const media = useApiData<{ media: MediaOption[] }>("/api/admin/media");

  const failure = detail.error ?? media.error;
  if (failure) return <PageError message={failure.message} backTo="/admin" backLabel="Về danh sách khoá" />;
  if (!detail.data || !media.data) return <PageLoader />;

  const { exercise, usedIn } = detail.data;
  const backHref = `/admin/courses/${exercise.courseId}/exercises`;

  return (
    <div className="space-y-5">
      <Link to={backHref} className="text-sm font-extrabold text-info hover:underline">
        ← Kho câu hỏi
      </Link>

      <div>
        <h1 className="text-2xl font-extrabold text-ink">Sửa câu hỏi #{exercise.id}</h1>

        {/* Câu hỏi nằm trong kho dùng chung: sửa một câu là đổi nội dung của MỌI
            bài đang dùng nó. Nói rõ ra để người soạn không bị bất ngờ. */}
        {usedIn.length > 0 ? (
          <p className="mt-1 text-sm font-bold text-ink-muted">
            Đang dùng trong{" "}
            {usedIn.map((u, i) => (
              <Fragment key={u.lessonId}>
                {i > 0 && ", "}
                <Link to={`/admin/lessons/${u.lessonId}`} className="text-info hover:underline">
                  {u.title}
                </Link>
              </Fragment>
            ))}
            . Sửa ở đây sẽ đổi nội dung ở tất cả những bài đó.
          </p>
        ) : (
          <p className="mt-1 text-sm font-bold text-streak-ink">
            Câu này chưa được gắn vào bài học nào — học viên chưa nhìn thấy nó.
          </p>
        )}
      </div>

      <ExerciseEditor
        key={exercise.id}
        courseId={exercise.courseId}
        media={media.data.media}
        backHref={backHref}
        initial={exercise}
      />

      <ExerciseDangerZone exerciseId={exercise.id} usedInCount={usedIn.length} backHref={backHref} />
    </div>
  );
}
