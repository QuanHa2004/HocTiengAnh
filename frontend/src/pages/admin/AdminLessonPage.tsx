import { Link, useParams } from "react-router";
import { LessonExercises, type BankExercise } from "@/components/admin/LessonExercises";
import { PageError, PageLoader } from "@/components/PageState";
import { useApiData } from "@/lib/useApiData";

interface LessonDetailResponse {
  lesson: {
    id: number;
    courseId: number;
    unitTitle: string;
    courseTitle: string;
    position: number;
    title: string | null;
    xpReward: number;
    isPublished: boolean;
  };
  exercises: Array<{ id: number; position: number }>;
}

interface ExerciseListResponse {
  exercises: Array<{
    id: number;
    type: string;
    promptText: string | null;
    instruction: string | null;
    difficulty: number;
    usedIn: number;
  }>;
}

export function AdminLessonPage() {
  const lessonId = Number(useParams().lessonId);
  const detail = useApiData<LessonDetailResponse>(lessonId > 0 ? `/api/admin/lessons/${lessonId}` : null);
  const courseId = detail.data?.lesson.courseId;
  // Nạp CẢ kho câu hỏi đang bật của khoá, không chỉ những câu đã gắn: người soạn
  // cần thấy đủ để chọn thêm, và một khoá thường chỉ có vài trăm câu.
  const bank = useApiData<ExerciseListResponse>(courseId ? `/api/admin/exercises?courseId=${courseId}&activeOnly=1` : null);

  const failure = detail.error ?? bank.error;
  if (failure) return <PageError message={failure.message} backTo="/admin" backLabel="Về danh sách khoá" />;
  if (!detail.data || !bank.data) return <PageLoader />;

  const { lesson } = detail.data;
  const exercises: BankExercise[] = bank.data.exercises.map((e) => ({
    id: e.id,
    type: e.type,
    label: e.promptText || e.instruction || `Câu #${e.id}`,
    difficulty: e.difficulty,
    usedIn: e.usedIn,
  }));
  const initialIds = detail.data.exercises.map((e) => e.id);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Link to={`/admin/courses/${lesson.courseId}`} className="text-sm font-extrabold text-info hover:underline">
          ← {lesson.courseTitle}
        </Link>
        <Link
          to={`/admin/courses/${lesson.courseId}/exercises/new`}
          className="ml-auto rounded-xl border-2 border-line-strong px-3 py-1.5 text-xs font-extrabold uppercase tracking-wide text-ink-muted transition-colors hover:bg-surface-alt"
        >
          + Soạn câu mới
        </Link>
      </div>

      <div>
        <h1 className="text-2xl font-extrabold text-ink">{lesson.title ?? `Bài ${lesson.position}`}</h1>
        <p className="mt-1 text-sm font-bold text-ink-muted">
          {lesson.unitTitle} · {lesson.xpReward} XP · {lesson.isPublished ? "đã xuất bản" : "nháp"}
        </p>
      </div>

      <LessonExercises
        key={initialIds.join(",")}
        lessonId={lesson.id}
        bank={exercises}
        initialIds={initialIds}
        onSaved={() => {
          detail.reload();
          bank.reload();
        }}
      />
    </div>
  );
}
