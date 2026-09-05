import Link from "next/link";
import { notFound } from "next/navigation";
import { ExerciseEditor, type ExerciseDraft } from "@/components/admin/ExerciseEditor";
import { ExerciseDangerZone } from "@/components/admin/ExerciseDangerZone";
import { toEditorPayload } from "@/lib/adminContent";
import { loadMediaOptions } from "@/lib/adminMedia";
import { query, queryOne, type Row } from "@/lib/db";

export const dynamic = "force-dynamic";

interface StoredExercise extends Row {
  id: number;
  course_id: number;
  type: "word_bank" | "matching_pairs" | "picture_selection" | "fill_blank";
  prompt_text: string | null;
  prompt_translation: string | null;
  instruction: string | null;
  explanation: string | null;
  difficulty: number;
  is_active: 0 | 1;
}

interface StoredOption extends Row {
  position: number;
  role: string;
  pair_key: string | null;
  label: string | null;
  image_asset_id: number | null;
  is_correct: 0 | 1;
}

export default async function EditExercisePage({
  params,
}: {
  params: Promise<{ exerciseId: string }>;
}) {
  const exerciseId = Number((await params).exerciseId);
  if (!Number.isInteger(exerciseId) || exerciseId <= 0) notFound();

  const exercise = await queryOne<StoredExercise>(
    `SELECT id, course_id, type, prompt_text, prompt_translation, instruction,
            explanation, difficulty, is_active
       FROM exercises WHERE id = ?`,
    [exerciseId],
  );
  if (!exercise) notFound();

  const options = await query<StoredOption>(
    `SELECT position, role, pair_key, label, image_asset_id, is_correct
       FROM exercise_options WHERE exercise_id = ? ORDER BY position`,
    [exerciseId],
  );

  const usedIn = await query<Row & { lesson_id: number; title: string | null; position: number }>(
    `SELECT le.lesson_id, l.title, l.position
       FROM lesson_exercises le
       JOIN lessons l ON l.id = le.lesson_id
      WHERE le.exercise_id = ?
      ORDER BY le.lesson_id`,
    [exerciseId],
  );

  const media = await loadMediaOptions();
  const backHref = `/admin/courses/${exercise.course_id}/exercises`;

  return (
    <div className="space-y-5">
      <Link href={backHref} className="text-sm font-extrabold text-info hover:underline">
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
              <span key={u.lesson_id}>
                {i > 0 && ", "}
                <Link href={`/admin/lessons/${u.lesson_id}`} className="text-info hover:underline">
                  {u.title ?? `Bài ${u.position}`}
                </Link>
              </span>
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
        courseId={exercise.course_id}
        media={media}
        backHref={backHref}
        initial={toEditorPayload(exercise, options) as ExerciseDraft}
      />

      <ExerciseDangerZone
        exerciseId={exercise.id}
        usedInCount={usedIn.length}
        backHref={backHref}
      />
    </div>
  );
}
