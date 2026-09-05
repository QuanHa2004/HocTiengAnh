import Link from "next/link";
import { notFound } from "next/navigation";
import { ExerciseEditor } from "@/components/admin/ExerciseEditor";
import { loadMediaOptions } from "@/lib/adminMedia";
import { queryOne, type Row } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function NewExercisePage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const courseId = Number((await params).courseId);
  if (!Number.isInteger(courseId) || courseId <= 0) notFound();

  const course = await queryOne<Row & { title: string }>(
    `SELECT title FROM courses WHERE id = ?`,
    [courseId],
  );
  if (!course) notFound();

  const media = await loadMediaOptions();
  const backHref = `/admin/courses/${courseId}/exercises`;

  return (
    <div className="space-y-5">
      <Link href={backHref} className="text-sm font-extrabold text-info hover:underline">
        ← Kho câu hỏi
      </Link>

      <div>
        <h1 className="text-2xl font-extrabold text-ink">Soạn câu hỏi</h1>
        <p className="mt-1 text-sm font-bold text-ink-muted">
          Câu hỏi được thêm vào kho của <b>{course.title}</b>. Gắn vào bài học ở bước sau.
        </p>
      </div>

      <ExerciseEditor courseId={courseId} media={media} backHref={backHref} />
    </div>
  );
}
