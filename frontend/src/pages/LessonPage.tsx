import { useParams } from "react-router";
import { PageError, PageLoader } from "@/components/PageState";
import { LessonRunner } from "@/components/lesson/LessonRunner";
import { useApiData } from "@/lib/useApiData";
import { useTitle } from "@/lib/useTitle";
import { NotFoundPage } from "@/pages/NotFoundPage";

interface LessonResponse {
  lesson: { id: number; title: string; unitTitle: string };
}

const START_BODY = {};

/** Màn làm bài — toàn màn hình, không có thanh điều hướng. */
export function LessonPage() {
  useTitle("Bài học · Học Tiếng Anh");
  const raw = useParams().lessonId ?? "";
  const id = Number(raw);
  const valid = Number.isInteger(id) && id > 0;
  const { data, error } = useApiData<LessonResponse>(valid ? `/api/lessons/${id}` : null);

  if (!valid || error?.status === 404) return <NotFoundPage />;
  if (error) return <PageError message={error.message} />;
  if (!data) return <PageLoader fullScreen />;

  return (
    <LessonRunner
      key={id}
      startPath={`/api/lessons/${id}/start`}
      startBody={START_BODY}
      title={`${data.lesson.unitTitle} · ${data.lesson.title}`}
    />
  );
}
