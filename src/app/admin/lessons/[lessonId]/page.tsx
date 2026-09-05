import Link from "next/link";
import { notFound } from "next/navigation";
import { LessonExercises, type BankExercise } from "@/components/admin/LessonExercises";
import { query, queryOne, type Row } from "@/lib/db";

export const dynamic = "force-dynamic";

interface LessonRow extends Row {
  id: number;
  course_id: number;
  position: number;
  title: string | null;
  lesson_type: string;
  xp_reward: number;
  is_published: 0 | 1;
  unit_title: string;
  course_title: string;
}

interface BankRow extends Row {
  id: number;
  type: string;
  prompt_text: string | null;
  instruction: string | null;
  difficulty: number;
  is_active: 0 | 1;
  used_in: number;
}

export default async function AdminLessonPage({
  params,
}: {
  params: Promise<{ lessonId: string }>;
}) {
  const lessonId = Number((await params).lessonId);
  if (!Number.isInteger(lessonId) || lessonId <= 0) notFound();

  const lesson = await queryOne<LessonRow>(
    `SELECT l.id, l.course_id, l.position, l.title, l.lesson_type, l.xp_reward, l.is_published,
            u.title AS unit_title, c.title AS course_title
       FROM lessons l
       JOIN units   u ON u.id = l.unit_id
       JOIN courses c ON c.id = l.course_id
      WHERE l.id = ?`,
    [lessonId],
  );
  if (!lesson) notFound();

  const attachedIds = await query<Row & { exercise_id: number }>(
    `SELECT exercise_id FROM lesson_exercises WHERE lesson_id = ? ORDER BY position`,
    [lessonId],
  );

  // Nạp CẢ kho câu hỏi của khoá, không chỉ những câu đã gắn: người soạn cần
  // thấy đủ để chọn thêm, và một khoá thường chỉ có vài trăm câu.
  const bank = await query<BankRow>(
    `SELECT e.id, e.type, e.prompt_text, e.instruction, e.difficulty, e.is_active,
            (SELECT COUNT(*) FROM lesson_exercises le WHERE le.exercise_id = e.id) AS used_in
       FROM exercises e
      WHERE e.course_id = ? AND e.is_active = 1
      ORDER BY e.id DESC
      LIMIT 500`,
    [lesson.course_id],
  );

  const exercises: BankExercise[] = bank.map((e) => ({
    id: e.id,
    type: e.type,
    label: e.prompt_text || e.instruction || `Câu #${e.id}`,
    difficulty: e.difficulty,
    usedIn: Number(e.used_in),
  }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href={`/admin/courses/${lesson.course_id}`}
          className="text-sm font-extrabold text-info hover:underline"
        >
          ← {lesson.course_title}
        </Link>
        <Link
          href={`/admin/courses/${lesson.course_id}/exercises/new`}
          className="ml-auto rounded-xl border-2 border-line-strong px-3 py-1.5 text-xs font-extrabold uppercase tracking-wide text-ink-muted transition-colors hover:bg-surface-alt"
        >
          + Soạn câu mới
        </Link>
      </div>

      <div>
        <h1 className="text-2xl font-extrabold text-ink">
          {lesson.title ?? `Bài ${lesson.position}`}
        </h1>
        <p className="mt-1 text-sm font-bold text-ink-muted">
          {lesson.unit_title} · {lesson.xp_reward} XP ·{" "}
          {lesson.is_published ? "đã xuất bản" : "nháp"}
        </p>
      </div>

      <LessonExercises
        lessonId={lesson.id}
        bank={exercises}
        initialIds={attachedIds.map((a) => a.exercise_id)}
      />
    </div>
  );
}
