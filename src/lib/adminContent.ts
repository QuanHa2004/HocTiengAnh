import type { PoolConnection } from "mysql2/promise";
import type { Row } from "@/lib/db";
import { ApiError } from "@/lib/http";
import type { ExerciseInput } from "@/lib/adminValidation";

/**
 * Lớp dịch giữa "cách người soạn bài nghĩ" và "cách database lưu".
 *
 * Bảng `exercise_options` dùng chung cho cả 4 dạng bài, phân biệt bằng cột
 * `role` và `pair_key` (xem chú thích trong db/schema/01_content.sql). Bắt
 * người soạn bài tự điền role/pair_key/position là cách chắc chắn sinh ra dữ
 * liệu hỏng: một câu nối cặp thiếu vế phải, một câu chọn ảnh có hai đáp án
 * đúng — cả hai đều lọt qua ràng buộc của MySQL nhưng làm người học kẹt giữa
 * bài. Vì vậy API quản trị nhận payload theo ĐÚNG hình dạng của từng dạng bài
 * (tokens, pairs, choices) rồi server tự khai triển ra các hàng option.
 *
 * Hệ quả: mọi câu hỏi tạo qua giao diện quản trị chắc chắn chấm được, vì cùng
 * một hàm sinh ra dữ liệu mà src/lib/grader.ts sẽ đọc.
 */

export type ExerciseType = ExerciseInput["type"];

/**
 * `grader` KHÔNG cho người dùng chọn: mỗi dạng bài chỉ có đúng một cách chấm.
 * Để người soạn chọn tự do thì chỉ sinh ra tổ hợp sai (word_bank chấm bằng
 * 'choice' sẽ không bao giờ đúng).
 */
const GRADER_BY_TYPE: Record<ExerciseType, string> = {
  word_bank: "token_order",
  matching_pairs: "set_match",
  picture_selection: "choice",
  fill_blank: "choice",
};

/** Dòng hướng dẫn mặc định, dùng khi người soạn để trống. */
const DEFAULT_INSTRUCTION: Record<ExerciseType, string> = {
  word_bank: "Sắp xếp các thẻ thành câu đúng",
  matching_pairs: "Chọn cặp tương ứng",
  picture_selection: "Chọn hình đúng",
  fill_blank: "Điền từ còn thiếu",
};

interface OptionRow {
  position: number;
  role: "choice" | "token" | "distractor" | "pair_left" | "pair_right";
  pair_key: string | null;
  label: string | null;
  sublabel: string | null;
  image_asset_id: number | null;
  is_correct: 0 | 1;
}

interface ExerciseColumns {
  type: ExerciseType;
  prompt_text: string | null;
  prompt_translation: string | null;
  instruction: string;
  explanation: string | null;
  correct_answer: string | null;
  grader: string;
  difficulty: number;
  image_asset_id: number | null;
  config: string | null;
  is_active: 0 | 1;
}

/**
 * Khai triển payload của người soạn thành các cột của `exercises` + danh sách
 * hàng `exercise_options`. Đây là nơi DUY NHẤT biết cách bố trí role/pair_key.
 */
export function expandExercise(input: ExerciseInput): {
  columns: ExerciseColumns;
  options: OptionRow[];
} {
  const options: OptionRow[] = [];
  let correctAnswer: string | null = null;
  let promptText: string | null = null;
  let config: string | null = null;

  switch (input.type) {
    case "word_bank": {
      promptText = input.promptText;
      // `position` của các thẻ role='token' CHÍNH LÀ thứ tự đúng của câu —
      // grader token_order so sánh theo đúng thứ tự này.
      input.tokens.forEach((label, i) => {
        options.push({
          position: i + 1,
          role: "token",
          pair_key: null,
          label,
          sublabel: null,
          image_asset_id: null,
          is_correct: 1,
        });
      });
      // Thẻ nhiễu xếp sau, không thuộc đáp án. Client trộn chung với thẻ đúng
      // rồi mới hiển thị nên người học không đoán được từ thứ tự.
      input.distractors.forEach((label, i) => {
        options.push({
          position: input.tokens.length + i + 1,
          role: "distractor",
          pair_key: null,
          label,
          sublabel: null,
          image_asset_id: null,
          is_correct: 0,
        });
      });
      correctAnswer = input.tokens.join(" ");
      break;
    }

    case "matching_pairs": {
      const n = input.pairs.length;
      input.pairs.forEach((pair, i) => {
        const key = `p${i + 1}`;
        options.push({
          position: i + 1,
          role: "pair_left",
          pair_key: key,
          label: pair.left,
          sublabel: null,
          image_asset_id: null,
          is_correct: 1,
        });
        options.push({
          position: n + i + 1,
          role: "pair_right",
          pair_key: key,
          label: pair.right,
          sublabel: null,
          image_asset_id: null,
          is_correct: 1,
        });
      });
      config = JSON.stringify({ pairCount: n });
      break;
    }

    case "picture_selection": {
      promptText = input.promptText;
      input.choices.forEach((choice, i) => {
        options.push({
          position: i + 1,
          role: "choice",
          pair_key: null,
          label: choice.label,
          sublabel: null,
          image_asset_id: choice.imageAssetId,
          is_correct: choice.isCorrect ? 1 : 0,
        });
      });
      correctAnswer = input.choices.find((c) => c.isCorrect)?.label ?? null;
      break;
    }

    case "fill_blank": {
      promptText = input.promptText;
      input.choices.forEach((choice, i) => {
        options.push({
          position: i + 1,
          role: "choice",
          pair_key: null,
          label: choice.label,
          sublabel: null,
          image_asset_id: null,
          is_correct: choice.isCorrect ? 1 : 0,
        });
      });
      correctAnswer = input.choices.find((c) => c.isCorrect)?.label ?? null;
      config = JSON.stringify({ blankIndex: 1 });
      break;
    }
  }

  return {
    columns: {
      type: input.type,
      prompt_text: promptText,
      prompt_translation: input.promptTranslation ?? null,
      instruction: input.instruction?.trim() || DEFAULT_INSTRUCTION[input.type],
      explanation: input.explanation ?? null,
      correct_answer: correctAnswer,
      grader: GRADER_BY_TYPE[input.type],
      difficulty: input.difficulty ?? 2,
      image_asset_id: null,
      config,
      is_active: input.isActive === false ? 0 : 1,
    },
    options,
  };
}

/**
 * Ghi câu hỏi: tạo mới nếu `exerciseId` là null, ngược lại sửa tại chỗ.
 *
 * Khi sửa thì XOÁ TOÀN BỘ option cũ rồi chèn lại. Nghe phí nhưng đúng: sửa
 * từng hàng sẽ vướng UNIQUE (exercise_id, position) khi người soạn đảo thứ tự
 * thẻ từ, và số option mỗi câu chỉ khoảng 4-12 hàng.
 *
 * `session_answers` cố ý KHÔNG có khoá ngoại tới exercises (xem 03_progress.sql)
 * nên lịch sử làm bài của học viên không bị ảnh hưởng khi câu hỏi đổi nội dung.
 */
export async function writeExercise(
  conn: PoolConnection,
  exerciseId: number | null,
  courseId: number,
  input: ExerciseInput,
): Promise<number> {
  const { columns, options } = expandExercise(input);

  let id = exerciseId;
  if (id === null) {
    const [result] = await conn.query<import("mysql2").ResultSetHeader>(
      `INSERT INTO exercises
         (course_id, type, prompt_text, prompt_translation, instruction, explanation,
          correct_answer, grader, difficulty, image_asset_id, config, is_active)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        courseId,
        columns.type,
        columns.prompt_text,
        columns.prompt_translation,
        columns.instruction,
        columns.explanation,
        columns.correct_answer,
        columns.grader,
        columns.difficulty,
        columns.image_asset_id,
        columns.config,
        columns.is_active,
      ],
    );
    id = result.insertId;
  } else {
    await conn.query(
      `UPDATE exercises
          SET type = ?, prompt_text = ?, prompt_translation = ?, instruction = ?,
              explanation = ?, correct_answer = ?, grader = ?, difficulty = ?,
              config = ?, is_active = ?
        WHERE id = ?`,
      [
        columns.type,
        columns.prompt_text,
        columns.prompt_translation,
        columns.instruction,
        columns.explanation,
        columns.correct_answer,
        columns.grader,
        columns.difficulty,
        columns.config,
        columns.is_active,
        id,
      ],
    );
    await conn.query(`DELETE FROM exercise_options WHERE exercise_id = ?`, [id]);
  }

  for (const o of options) {
    await conn.query(
      `INSERT INTO exercise_options
         (exercise_id, position, role, pair_key, label, sublabel, image_asset_id, is_correct)
       VALUES (?,?,?,?,?,?,?,?)`,
      [id, o.position, o.role, o.pair_key, o.label, o.sublabel, o.image_asset_id, o.is_correct],
    );
  }

  return id;
}

interface StoredExercise extends Row {
  id: number;
  course_id: number;
  type: ExerciseType;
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

/**
 * Chiều ngược lại của expandExercise: gom các hàng option về đúng hình dạng mà
 * form soạn bài đang dùng, để mở lại câu hỏi cũ lên sửa.
 *
 * Hàm này CHỈ được gọi trong khu vực quản trị. Nó trả về cả đáp án đúng — khác
 * hẳn toClientExercise() ở src/lib/exercises.ts vốn phải giấu đáp án đi.
 */
export function toEditorPayload(exercise: StoredExercise, options: StoredOption[]) {
  const base = {
    id: exercise.id,
    courseId: exercise.course_id,
    type: exercise.type,
    promptTranslation: exercise.prompt_translation,
    instruction: exercise.instruction,
    explanation: exercise.explanation,
    difficulty: exercise.difficulty,
    isActive: exercise.is_active === 1,
  };

  const byRole = (role: string) =>
    options.filter((o) => o.role === role).sort((a, b) => a.position - b.position);

  switch (exercise.type) {
    case "word_bank":
      return {
        ...base,
        promptText: exercise.prompt_text ?? "",
        tokens: byRole("token").map((o) => o.label ?? ""),
        distractors: byRole("distractor").map((o) => o.label ?? ""),
      };

    case "matching_pairs": {
      const rights = new Map(byRole("pair_right").map((o) => [o.pair_key, o.label ?? ""]));
      return {
        ...base,
        pairs: byRole("pair_left").map((o) => ({
          left: o.label ?? "",
          right: rights.get(o.pair_key) ?? "",
        })),
      };
    }

    case "picture_selection":
      return {
        ...base,
        promptText: exercise.prompt_text ?? "",
        choices: byRole("choice").map((o) => ({
          label: o.label ?? "",
          imageAssetId: o.image_asset_id ?? 0,
          isCorrect: o.is_correct === 1,
        })),
      };

    case "fill_blank":
      return {
        ...base,
        promptText: exercise.prompt_text ?? "",
        choices: byRole("choice").map((o) => ({
          label: o.label ?? "",
          isCorrect: o.is_correct === 1,
        })),
      };
  }
}

/**
 * Đồng bộ lại các cột đếm đã cache sau khi thêm/xoá bài học.
 *
 * `units.lesson_count` được view v_learning_path đọc để vẽ cây bài học. Nếu
 * quên cập nhật, cây sẽ hiện sai số node và smoke test bắt lỗi ngay.
 */
export async function syncUnitLessonCount(conn: PoolConnection, unitId: number): Promise<void> {
  await conn.query(
    `UPDATE units u
        SET u.lesson_count = (
              SELECT COUNT(*) FROM lessons l
               WHERE l.unit_id = u.id AND l.is_published = 1)
      WHERE u.id = ?`,
    [unitId],
  );
}

/**
 * Đồng bộ `lessons.exercise_count` — số câu mỗi lượt học, dùng làm LIMIT khi
 * bắt đầu bài. Đặt bằng đúng số câu đang gắn vào bài để không có câu nào bị
 * cắt mất một cách khó hiểu.
 */
export async function syncLessonExerciseCount(
  conn: PoolConnection,
  lessonId: number,
): Promise<void> {
  await conn.query(
    `UPDATE lessons l
        SET l.exercise_count = GREATEST(1, (
              SELECT COUNT(*) FROM lesson_exercises le WHERE le.lesson_id = l.id))
      WHERE l.id = ?`,
    [lessonId],
  );
}

/** Tăng content_version để client biết cache nội dung cũ đã hết hạn. */
export async function bumpCourseVersion(
  conn: PoolConnection,
  courseId: number,
): Promise<void> {
  await conn.query(
    `UPDATE courses SET content_version = content_version + 1 WHERE id = ?`,
    [courseId],
  );
}

/** Vị trí kế tiếp trong một danh sách có thứ tự (chặng, phần, bài). */
export async function nextPosition(
  conn: PoolConnection,
  table: "sections" | "units" | "lessons",
  column: "course_id" | "section_id" | "unit_id",
  parentId: number,
): Promise<number> {
  // Tên bảng/cột chỉ đến từ union type ở trên, không phải từ input người dùng.
  const [rows] = await conn.query<Row[]>(
    `SELECT COALESCE(MAX(position), 0) + 1 AS next FROM ${table} WHERE ${column} = ?`,
    [parentId],
  );
  return Number((rows[0] as { next: number }).next);
}

/** Chặn thao tác trên khoá học không tồn tại, trả 404 thay vì lỗi khoá ngoại. */
export function assertFound<T>(value: T | null | undefined, what: string): T {
  if (value == null) throw ApiError.notFound(`Khong tim thay ${what}`);
  return value;
}

/**
 * Dựng mệnh đề SET cho PATCH: chỉ ghi những trường CÓ MẶT trong body.
 *
 * Phân biệt "không gửi trường này" với "gửi null" là cần thiết — bỏ trống mô
 * tả (null) khác hẳn với không đụng tới mô tả. Vì vậy dùng `key in input` chứ
 * không phải `input[key] !== undefined`.
 *
 * Tên cột lấy từ bảng ánh xạ cố định do lập trình viên khai, không bao giờ từ
 * body request — nên nối thẳng vào SQL là an toàn.
 */
export function buildUpdate<T extends object>(
  input: T,
  columnByKey: Partial<Record<keyof T & string, string>>,
): { setSql: string; params: unknown[] } {
  const sets: string[] = [];
  const params: unknown[] = [];

  for (const [key, column] of Object.entries(columnByKey) as [string, string][]) {
    if (!(key in input)) continue;
    const value = (input as Record<string, unknown>)[key];
    sets.push(`${column} = ?`);
    params.push(typeof value === "boolean" ? (value ? 1 : 0) : value);
  }

  if (sets.length === 0) {
    throw ApiError.badRequest("Khong co truong nao de cap nhat");
  }
  return { setSql: sets.join(", "), params };
}
