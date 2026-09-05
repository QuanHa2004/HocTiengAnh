import { execute, query, queryOne, type Row } from "@/lib/db";
import { ApiError } from "@/lib/http";
import type {
  LessonNode,
  LessonNodeStatus,
  SectionNode,
  SessionMode,
  SessionState,
  UnitNode,
} from "@/types/api";

/* -------------------------------------------------------------------------- */
/* Phiên làm bài                                                               */
/* -------------------------------------------------------------------------- */

export interface SessionRow extends Row {
  id: number;
  user_id: number;
  course_id: number;
  lesson_id: number | null;
  mode: SessionMode;
  state: SessionState;
  total_exercises: number;
  correct_count: number;
  wrong_count: number;
  max_combo: number;
  hearts_lost: number;
  started_at: Date;
}

/** Nạp phiên và kiểm tra quyền sở hữu trong cùng một truy vấn. */
export async function loadOwnedSession(
  sessionId: number,
  userId: number,
): Promise<SessionRow> {
  const session = await queryOne<SessionRow>(
    `SELECT id, user_id, course_id, lesson_id, mode, state, total_exercises,
            correct_count, wrong_count, max_combo, hearts_lost, started_at
       FROM lesson_sessions
      WHERE id = ? AND user_id = ?
      LIMIT 1`,
    [sessionId, userId],
  );

  if (!session) throw ApiError.notFound("Khong tim thay phien hoc");
  return session;
}

export function assertActive(session: SessionRow): void {
  if (session.state !== "active") {
    throw new ApiError(
      409,
      "SESSION_NOT_ACTIVE",
      `Phien hoc da o trang thai "${session.state}"`,
    );
  }
}

/**
 * Số câu KHÁC NHAU đã trả lời đúng trong phiên.
 *
 * Dùng DISTINCT thay vì đếm số hàng: một câu trả lời sai rồi được đẩy lại cuối
 * bài, khi làm đúng chỉ được tính một lần. Nếu đếm số hàng is_correct=1 thì
 * người dùng có thể trả lời đi trả lời lại một câu dễ để kết thúc bài sớm.
 */
export async function distinctCorrectCount(sessionId: number): Promise<number> {
  const row = await queryOne<Row & { n: number }>(
    `SELECT COUNT(DISTINCT exercise_id) AS n
       FROM session_answers
      WHERE session_id = ? AND is_correct = 1`,
    [sessionId],
  );
  return Number(row?.n ?? 0);
}

/** Chuỗi trả lời đúng liên tiếp tính tới câu mới nhất. */
export async function currentCombo(sessionId: number): Promise<number> {
  const rows = await query<Row & { is_correct: number }>(
    `SELECT is_correct FROM session_answers
      WHERE session_id = ? ORDER BY id DESC LIMIT 50`,
    [sessionId],
  );

  let combo = 0;
  for (const r of rows) {
    if (r.is_correct !== 1) break;
    combo++;
  }
  return combo;
}

/* -------------------------------------------------------------------------- */
/* Mở khoá bài học                                                             */
/* -------------------------------------------------------------------------- */

interface PathPositionRow extends Row {
  course_id: number;
  path_index: number;
}

/**
 * Kiểm tra người dùng có được phép vào node này chưa.
 *
 * BẮT BUỘC kiểm tra ở server. Giao diện có vẽ ổ khoá xám thì client vẫn gọi
 * thẳng API với lessonId bất kỳ được — không chặn ở đây là mở toàn bộ khoá học.
 */
export async function assertLessonUnlocked(
  userId: number,
  lessonId: number,
): Promise<void> {
  const position = await queryOne<PathPositionRow>(
    `SELECT course_id, path_index FROM v_learning_path WHERE lesson_id = ? LIMIT 1`,
    [lessonId],
  );

  if (!position) throw ApiError.notFound("Bai hoc chua duoc xuat ban");
  if (position.path_index <= 1) return; // node đầu tiên luôn mở

  const previous = await queryOne<Row & { done: number }>(
    `SELECT IF(ulp.status = 'completed', 1, 0) AS done
       FROM v_learning_path vp
       LEFT JOIN user_lesson_progress ulp
              ON ulp.user_id = ? AND ulp.lesson_id = vp.lesson_id
      WHERE vp.course_id = ? AND vp.path_index = ?
      LIMIT 1`,
    [userId, position.course_id, position.path_index - 1],
  );

  if (!previous || previous.done !== 1) {
    throw new ApiError(
      403,
      "LESSON_LOCKED",
      "Ban can hoan thanh bai truoc do",
    );
  }
}

/* -------------------------------------------------------------------------- */
/* Ghi danh                                                                    */
/* -------------------------------------------------------------------------- */

/** Ghi danh nếu chưa có. Idempotent. */
export async function ensureEnrolled(userId: number, courseId: number): Promise<void> {
  await execute(
    `INSERT INTO user_courses (user_id, course_id) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE is_active = 1`,
    [userId, courseId],
  );
}

/* -------------------------------------------------------------------------- */
/* Dựng learning path                                                          */
/* -------------------------------------------------------------------------- */

interface PathRow extends Row {
  section_id: number;
  section_pos: number;
  section_title: string;
  section_color: string;
  unit_id: number;
  unit_pos: number;
  unit_title: string;
  unit_description: string | null;
  unit_color: string;
  lesson_count: number;
  lesson_id: number;
  lesson_pos: number;
  lesson_title: string | null;
  lesson_type: "lesson" | "unit_test";
  xp_reward: number;
  path_index: number;
  status: "in_progress" | "completed" | null;
  best_accuracy: number | null;
  times_completed: number | null;
}

interface UnitProgressRow extends Row {
  unit_id: number;
  lessons_completed: number;
  is_completed: number;
}

/**
 * Trả về cây section -> unit -> lesson kèm trạng thái từng node.
 *
 * Chỉ 2 truy vấn cho cả màn hình /learn:
 *   1) v_learning_path LEFT JOIN user_lesson_progress  (range scan theo user)
 *   2) user_unit_progress                              (range scan theo user)
 *
 * Trạng thái node được SUY RA chứ không lưu: xem docs/DATABASE.md mục 2.4.
 * Đúng một node mang trạng thái "active" — node chưa xong đầu tiên có node liền
 * trước đã xong; những node sau nó đều "locked".
 */
export async function buildLearningPath(
  userId: number,
  courseId: number,
): Promise<SectionNode[]> {
  const [rows, unitProgress] = await Promise.all([
    query<PathRow>(
      `SELECT vp.section_id, vp.section_pos, vp.section_title, vp.section_color,
              vp.unit_id, vp.unit_pos, vp.unit_title, vp.unit_description,
              vp.unit_color, vp.lesson_count,
              vp.lesson_id, vp.lesson_pos, vp.lesson_title, vp.lesson_type,
              vp.xp_reward, vp.path_index,
              ulp.status, ulp.best_accuracy, ulp.times_completed
         FROM v_learning_path vp
         LEFT JOIN user_lesson_progress ulp
                ON ulp.user_id = ? AND ulp.lesson_id = vp.lesson_id
        WHERE vp.course_id = ?
        ORDER BY vp.path_index`,
      [userId, courseId],
    ),
    query<UnitProgressRow>(
      `SELECT unit_id, lessons_completed, is_completed
         FROM user_unit_progress WHERE user_id = ?`,
      [userId],
    ),
  ]);

  const unitMap = new Map(unitProgress.map((u) => [u.unit_id, u]));

  // Đi một lượt theo path_index để quyết định node nào "active".
  let activeAssigned = false;
  const statuses = new Map<number, LessonNodeStatus>();
  for (const r of rows) {
    if (r.status === "completed") {
      statuses.set(r.lesson_id, "completed");
      continue;
    }
    if (!activeAssigned) {
      statuses.set(r.lesson_id, "active");
      activeAssigned = true;
    } else {
      statuses.set(r.lesson_id, "locked");
    }
  }

  const sections: SectionNode[] = [];
  let section: SectionNode | undefined;
  let unit: UnitNode | undefined;

  for (const r of rows) {
    if (!section || section.sectionId !== r.section_id) {
      section = {
        sectionId: r.section_id,
        position: r.section_pos,
        title: r.section_title,
        subtitle: null,
        colorHex: r.section_color,
        units: [],
      };
      sections.push(section);
      unit = undefined;
    }

    if (!unit || unit.unitId !== r.unit_id) {
      const progress = unitMap.get(r.unit_id);
      unit = {
        unitId: r.unit_id,
        position: r.unit_pos,
        title: r.unit_title,
        description: r.unit_description,
        colorHex: r.unit_color,
        lessonCount: r.lesson_count,
        lessonsCompleted: progress?.lessons_completed ?? 0,
        isCompleted: progress?.is_completed === 1,
        lessons: [],
      };
      section.units.push(unit);
    }

    const lesson: LessonNode = {
      lessonId: r.lesson_id,
      position: r.lesson_pos,
      title: r.lesson_title ?? `Bai ${r.lesson_pos}`,
      lessonType: r.lesson_type,
      xpReward: r.xp_reward,
      status: statuses.get(r.lesson_id) ?? "locked",
      bestAccuracy: r.best_accuracy ?? 0,
      timesCompleted: r.times_completed ?? 0,
    };
    unit.lessons.push(lesson);
  }

  return sections;
}
