import { parseJson, type ExerciseRecord, type OptionRow } from "@/lib/exercises";
import type { ClientAnswer } from "@/types/api";

export interface GradeResult {
  correct: boolean;
  /** Đáp án đúng dạng chuỗi, để hiện ở khung phản hồi đỏ khi trả lời sai. */
  expected: string;
  /** Giải thích ngữ pháp, chỉ trả về khi sai. */
  explanation: string | null;
}

/**
 * Chấm một câu trả lời. LUÔN chạy ở server: client không hề biết đáp án, nó chỉ
 * gửi lên id của các lựa chọn nó đã bấm.
 *
 * Thuật toán chấm chọn theo cột `exercises.grader`, không theo `type` — nhờ vậy
 * một dạng bài mới có thể tái dùng thuật toán cũ mà không sửa hàm này.
 */
export function gradeAnswer(record: ExerciseRecord, answer: ClientAnswer): GradeResult {
  const { row, options } = record;
  const explanation = row.explanation;

  switch (row.grader) {
    case "choice":
      return { ...gradeChoice(options, answer), explanation };
    case "token_order":
      return { ...gradeTokenOrder(row.correct_answer, options, answer), explanation };
    case "set_match":
      return { ...gradeSetMatch(options, answer), explanation };
    case "normalized":
      return {
        ...gradeText(row.correct_answer, row.answer_alternatives, answer, true),
        explanation,
      };
    case "exact":
      return {
        ...gradeText(row.correct_answer, row.answer_alternatives, answer, false),
        explanation,
      };
  }
}

/* -------------------------------------------------------------------------- */
/* choice — chọn ảnh đúng, điền từ vào chỗ trống                                */
/* -------------------------------------------------------------------------- */

function gradeChoice(options: OptionRow[], answer: ClientAnswer) {
  const choices = options.filter((o) => o.role === "choice");
  const correct = choices.find((o) => o.is_correct === 1);
  const expected = correct?.label ?? "";

  const picked = answer.optionIds ?? [];
  if (picked.length !== 1) return { correct: false, expected };

  return { correct: correct != null && picked[0] === correct.id, expected };
}

/* -------------------------------------------------------------------------- */
/* token_order — xếp từ thành câu                                              */
/* -------------------------------------------------------------------------- */

function gradeTokenOrder(
  correctAnswer: string | null,
  options: OptionRow[],
  answer: ClientAnswer,
) {
  const tokens = options
    .filter((o) => o.role === "token")
    .sort((a, b) => a.position - b.position);

  const expected = correctAnswer ?? tokens.map((t) => t.label ?? "").join(" ");
  const picked = answer.optionIds ?? [];

  if (picked.length !== tokens.length) return { correct: false, expected };

  // Đúng khi dãy thẻ người dùng xếp trùng khớp cả về phần tử LẪN thứ tự.
  const correct = tokens.every((t, i) => t.id === picked[i]);
  return { correct, expected };
}

/* -------------------------------------------------------------------------- */
/* set_match — nối cặp từ                                                      */
/* -------------------------------------------------------------------------- */

function gradeSetMatch(options: OptionRow[], answer: ClientAnswer) {
  const lefts = options.filter((o) => o.role === "pair_left");
  const rights = options.filter((o) => o.role === "pair_right");

  const rightByKey = new Map(rights.map((r) => [r.pair_key, r]));
  const expected = lefts
    .map((l) => `${l.label} = ${rightByKey.get(l.pair_key)?.label ?? "?"}`)
    .join(", ");

  const pairs = answer.pairs ?? [];
  if (pairs.length !== lefts.length) return { correct: false, expected };

  const leftById = new Map(lefts.map((o) => [o.id, o]));
  const rightById = new Map(rights.map((o) => [o.id, o]));
  const usedLeft = new Set<number>();
  const usedRight = new Set<number>();

  for (const [leftId, rightId] of pairs) {
    const left = leftById.get(leftId);
    const right = rightById.get(rightId);

    // Mỗi ô chỉ được dùng một lần; nối sai cột cũng là sai.
    if (!left || !right) return { correct: false, expected };
    if (usedLeft.has(leftId) || usedRight.has(rightId)) {
      return { correct: false, expected };
    }
    if (left.pair_key == null || left.pair_key !== right.pair_key) {
      return { correct: false, expected };
    }

    usedLeft.add(leftId);
    usedRight.add(rightId);
  }

  return { correct: true, expected };
}

/* -------------------------------------------------------------------------- */
/* normalized / exact — gõ tự do (dành cho dạng nghe chép sau này)              */
/* -------------------------------------------------------------------------- */

function gradeText(
  correctAnswer: string | null,
  alternatives: unknown,
  answer: ClientAnswer,
  normalized: boolean,
) {
  const expected = correctAnswer ?? "";
  const text = answer.text ?? "";

  const accepted = [expected, ...(parseJson<string[]>(alternatives) ?? [])];
  const prepare = normalized ? normalizeText : (s: string) => s.trim();
  const target = prepare(text);

  return { correct: accepted.some((a) => prepare(a) === target), expected };
}

/**
 * Chuẩn hoá trước khi so sánh: bỏ hoa/thường, dấu câu, khoảng trắng thừa.
 * "I'm a student." và "im a student" đều được chấp nhận cho "I am a student"
 * chỉ khi câu đó nằm trong answer_alternatives — chuẩn hoá KHÔNG tự bung dạng
 * viết tắt, vì làm vậy dễ chấp nhận nhầm những câu sai ngữ pháp.
 */
export function normalizeText(input: string): string {
  return input
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[.,!?;:"'`‘’“”()[\]{}]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
