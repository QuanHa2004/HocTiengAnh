import { query, type Row } from "@/lib/db";
import {
  loadExercises,
  shuffleSeed,
  toClientExercise,
} from "@/lib/exercises";
import { distinctCorrectCount, type SessionRow } from "@/lib/learning";
import type { ClientExercise, SessionSummary } from "@/types/api";

/**
 * Danh sách câu hỏi của một phiên.
 *
 * Với mode 'lesson'/'unit_test' thì lấy thẳng theo lesson_exercises.
 *
 * Với mode 'practice' thì bài được sinh động từ những bài user đã học xong, và
 * schema KHÔNG lưu danh sách đó. Thay vì thêm bảng, ta bốc lại bằng một phép
 * xáo trộn CÓ HẠT GIỐNG là chính session.id: cùng một phiên luôn cho ra đúng
 * cùng một danh sách, nên người dùng tải lại trang giữa bài vẫn học tiếp được.
 */
export async function sessionExerciseIds(session: SessionRow): Promise<number[]> {
  if (session.lesson_id != null) {
    const rows = await query<Row & { exercise_id: number }>(
      `SELECT le.exercise_id
         FROM lesson_exercises le
         JOIN exercises e ON e.id = le.exercise_id AND e.is_active = 1
        WHERE le.lesson_id = ?
        ORDER BY le.position
        LIMIT ?`,
      [session.lesson_id, session.total_exercises],
    );
    return rows.map((r) => r.exercise_id);
  }

  const pool = await practicePool(session.user_id, session.course_id);
  return deterministicPick(pool, session.total_exercises, session.id);
}

/** Kho câu hỏi cho bài luyện tập: mọi câu thuộc các bài user đã hoàn thành. */
export async function practicePool(
  userId: number,
  courseId: number,
): Promise<number[]> {
  const rows = await query<Row & { exercise_id: number }>(
    `SELECT DISTINCT le.exercise_id
       FROM user_lesson_progress ulp
       JOIN lessons l          ON l.id = ulp.lesson_id AND l.course_id = ?
       JOIN lesson_exercises le ON le.lesson_id = ulp.lesson_id
       JOIN exercises e         ON e.id = le.exercise_id AND e.is_active = 1
      WHERE ulp.user_id = ? AND ulp.status = 'completed'
      ORDER BY le.exercise_id`,
    [courseId, userId],
  );
  return rows.map((r) => r.exercise_id);
}

/** Bốc n phần tử theo hạt giống — cùng seed luôn cho cùng kết quả. */
export function deterministicPick<T>(items: T[], n: number, seed: number): T[] {
  const out = [...items];
  let a = seed >>> 0;
  const rand = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out.slice(0, n);
}

export function toSessionSummary(session: SessionRow): SessionSummary {
  return {
    id: session.id,
    mode: session.mode,
    state: session.state,
    lessonId: session.lesson_id,
    totalExercises: session.total_exercises,
    correctCount: session.correct_count,
    wrongCount: session.wrong_count,
    startedAt: session.started_at.toISOString(),
  };
}

export interface SessionPayload {
  session: SessionSummary;
  exercises: ClientExercise[];
  /** Câu đã làm đúng — client dùng để nhảy tiếp khi khôi phục bài đang dở. */
  answeredExerciseIds: number[];
}

export async function buildSessionPayload(
  session: SessionRow,
): Promise<SessionPayload> {
  const ids = await sessionExerciseIds(session);
  const [records, answered] = await Promise.all([
    loadExercises(ids),
    answeredCorrectIds(session.id),
  ]);

  const exercises = ids
    .map((id) => records.get(id))
    .filter((r): r is NonNullable<typeof r> => r != null)
    .map((r) => toClientExercise(r, shuffleSeed(session.id, r.row.id)));

  return {
    session: toSessionSummary(session),
    exercises,
    answeredExerciseIds: answered,
  };
}

async function answeredCorrectIds(sessionId: number): Promise<number[]> {
  const rows = await query<Row & { exercise_id: number }>(
    `SELECT DISTINCT exercise_id FROM session_answers
      WHERE session_id = ? AND is_correct = 1`,
    [sessionId],
  );
  return rows.map((r) => r.exercise_id);
}

export { distinctCorrectCount };
