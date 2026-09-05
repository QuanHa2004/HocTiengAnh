import { requireUser } from "@/lib/auth";
import { execute, queryOne, type Row } from "@/lib/db";
import { loadExercise } from "@/lib/exercises";
import { gradeAnswer } from "@/lib/grader";
import { getHeartsState, loseHeart } from "@/lib/hearts";
import { ApiError, ok, parseBody, parseId, route } from "@/lib/http";
import {
  assertActive,
  currentCombo,
  distinctCorrectCount,
  loadOwnedSession,
  type SessionRow,
} from "@/lib/learning";
import { answerSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * POST /api/sessions/:sessionId/answer — chấm MỘT câu trả lời.
 *
 * Toàn bộ việc chấm nằm ở server. Client chỉ gửi lên id các lựa chọn nó đã bấm;
 * nó không hề nhận đáp án lúc tải bài (xem toClientExercise). Đáp án đúng chỉ
 * được tiết lộ trong phản hồi của chính request này, và chỉ khi trả lời sai.
 */
export const POST = route(
  async (request: Request, ctx: { params: Promise<{ sessionId: string }> }) => {
    const user = await requireUser();
    const { sessionId: raw } = await ctx.params;
    const sessionId = parseId(raw, "sessionId");
    const input = await parseBody(request, answerSchema);

    const session = await loadOwnedSession(sessionId, user.id);
    assertActive(session);

    await assertExerciseBelongsToSession(session, input.exerciseId);

    const record = await loadExercise(input.exerciseId);
    if (!record) throw ApiError.notFound("Cau hoi khong ton tai");

    const result = gradeAnswer(record, input.answer);

    // Câu này đã trả lời trong phiên chưa -> đánh dấu là lượt làm lại
    const seen = await queryOne<Row & { n: number }>(
      `SELECT COUNT(*) AS n FROM session_answers WHERE session_id = ? AND exercise_id = ?`,
      [sessionId, input.exerciseId],
    );
    const isRetry = Number(seen?.n ?? 0) > 0;

    const position = await queryOne<Row & { n: number }>(
      `SELECT COUNT(*) AS n FROM session_answers WHERE session_id = ?`,
      [sessionId],
    );

    await execute(
      `INSERT INTO session_answers
         (session_id, exercise_id, position, is_correct, is_retry, user_answer, time_taken_ms)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        sessionId,
        input.exerciseId,
        Math.min(255, Number(position?.n ?? 0) + 1),
        result.correct ? 1 : 0,
        isRetry ? 1 : 0,
        serializeAnswer(input.answer),
        input.timeMs ?? 0,
      ],
    );

    // Bài luyện tập không trừ tim — đó là lý do nó tồn tại.
    let heartsLeft: number | null = null;
    if (!result.correct && session.mode !== "practice") {
      heartsLeft = await loseHeart(user.id);
    }

    const [correctCount, combo] = await Promise.all([
      distinctCorrectCount(sessionId),
      currentCombo(sessionId),
    ]);

    await execute(
      `UPDATE lesson_sessions
          SET correct_count = ?,
              wrong_count   = wrong_count + ?,
              hearts_lost   = hearts_lost + ?,
              max_combo     = GREATEST(max_combo, ?),
              duration_ms   = TIMESTAMPDIFF(SECOND, started_at, NOW()) * 1000
        WHERE id = ?`,
      [
        Math.min(255, correctCount),
        result.correct ? 0 : 1,
        heartsLeft !== null ? 1 : 0,
        Math.min(255, combo),
        sessionId,
      ],
    );

    // Hết tim giữa chừng -> phiên hỏng, không thể hoàn thành để lấy XP.
    let state = session.state;
    if (heartsLeft === 0) {
      await execute(`UPDATE lesson_sessions SET state = 'failed' WHERE id = ?`, [
        sessionId,
      ]);
      state = "failed";
    }

    return ok({
      correct: result.correct,
      // Chỉ lộ đáp án khi user đã trả lời sai câu đó.
      expected: result.correct ? null : result.expected,
      explanation: result.correct ? null : result.explanation,
      combo,
      progress: { correct: correctCount, total: session.total_exercises },
      hearts: await getHeartsState(user.id),
      sessionState: state,
      finished: correctCount >= session.total_exercises,
    });
  },
);

/**
 * Chặn việc gửi lên một exercise_id tuỳ ý.
 *
 * Không có bước này thì người dùng có thể bốc câu dễ nhất trong toàn bộ khoá học
 * và trả lời đúng đủ số lần để hoàn thành bất kỳ bài nào.
 */
async function assertExerciseBelongsToSession(
  session: SessionRow,
  exerciseId: number,
): Promise<void> {
  if (session.lesson_id != null) {
    const row = await queryOne<Row & { n: number }>(
      `SELECT COUNT(*) AS n FROM lesson_exercises
        WHERE lesson_id = ? AND exercise_id = ?`,
      [session.lesson_id, exerciseId],
    );
    if (Number(row?.n ?? 0) === 0) {
      throw ApiError.badRequest("Cau hoi khong thuoc bai hoc nay");
    }
    return;
  }

  // Phiên luyện tập: câu phải thuộc một bài user ĐÃ hoàn thành.
  const row = await queryOne<Row & { n: number }>(
    `SELECT COUNT(*) AS n
       FROM user_lesson_progress ulp
       JOIN lesson_exercises le ON le.lesson_id = ulp.lesson_id
      WHERE ulp.user_id = ? AND ulp.status = 'completed' AND le.exercise_id = ?`,
    [session.user_id, exerciseId],
  );
  if (Number(row?.n ?? 0) === 0) {
    throw ApiError.badRequest("Cau hoi khong thuoc pham vi on tap cua ban");
  }
}

/** Lưu lại đáp án thô để sau này phân tích user hay sai kiểu gì. */
function serializeAnswer(answer: {
  optionIds?: number[];
  pairs?: [number, number][];
  text?: string;
}): string {
  if (answer.text != null) return answer.text.slice(0, 500);
  if (answer.pairs != null) return JSON.stringify(answer.pairs).slice(0, 500);
  return JSON.stringify(answer.optionIds ?? []).slice(0, 500);
}
