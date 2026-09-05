import { query, type Row } from "@/lib/db";
import type {
  Chip,
  Choice,
  ClientExercise,
  ExerciseType,
  GraderType,
} from "@/types/api";

/* -------------------------------------------------------------------------- */
/* Hàng lấy từ database                                                        */
/* -------------------------------------------------------------------------- */

export interface ExerciseRow extends Row {
  id: number;
  type: ExerciseType;
  prompt_text: string | null;
  prompt_translation: string | null;
  instruction: string | null;
  correct_answer: string | null;
  answer_alternatives: unknown;
  grader: GraderType;
  explanation: string | null;
  config: unknown;
  audio_key: string | null;
  image_key: string | null;
}

export interface OptionRow extends Row {
  id: number;
  exercise_id: number;
  position: number;
  role: "choice" | "token" | "distractor" | "pair_left" | "pair_right";
  pair_key: string | null;
  label: string | null;
  sublabel: string | null;
  is_correct: number;
  image_key: string | null;
  audio_key: string | null;
}

/** Một câu hỏi kèm toàn bộ lựa chọn — dạng đầy đủ, CHỈ dùng ở server. */
export interface ExerciseRecord {
  row: ExerciseRow;
  options: OptionRow[];
}

/* -------------------------------------------------------------------------- */
/* Nạp dữ liệu                                                                 */
/* -------------------------------------------------------------------------- */

export async function loadExercises(ids: number[]): Promise<Map<number, ExerciseRecord>> {
  const result = new Map<number, ExerciseRecord>();
  if (ids.length === 0) return result;

  const rows = await query<ExerciseRow>(
    `SELECT e.id, e.type, e.prompt_text, e.prompt_translation, e.instruction,
            e.correct_answer, e.answer_alternatives, e.grader, e.explanation, e.config,
            am.storage_key AS audio_key, im.storage_key AS image_key
       FROM exercises e
       LEFT JOIN media_assets am ON am.id = e.audio_asset_id
       LEFT JOIN media_assets im ON im.id = e.image_asset_id
      WHERE e.id IN (?) AND e.is_active = 1`,
    [ids],
  );

  const options = await query<OptionRow>(
    `SELECT o.id, o.exercise_id, o.position, o.role, o.pair_key, o.label, o.sublabel,
            o.is_correct,
            im.storage_key AS image_key, am.storage_key AS audio_key
       FROM exercise_options o
       LEFT JOIN media_assets im ON im.id = o.image_asset_id
       LEFT JOIN media_assets am ON am.id = o.audio_asset_id
      WHERE o.exercise_id IN (?)
      ORDER BY o.exercise_id, o.position`,
    [ids],
  );

  for (const row of rows) result.set(row.id, { row, options: [] });
  for (const opt of options) result.get(opt.exercise_id)?.options.push(opt);

  return result;
}

export async function loadExercise(id: number): Promise<ExerciseRecord | null> {
  const map = await loadExercises([id]);
  return map.get(id) ?? null;
}

/* -------------------------------------------------------------------------- */
/* Chuyển sang dạng an toàn để gửi cho client                                  */
/* -------------------------------------------------------------------------- */

function mediaUrl(key: string | null): string | null {
  if (!key) return null;
  const base = process.env.NEXT_PUBLIC_MEDIA_BASE_URL ?? "";
  return `${base.replace(/\/+$/, "")}/${key.replace(/^\/+/, "")}`;
}

/**
 * PRNG có hạt giống (mulberry32). Dùng để xáo trộn lựa chọn theo cặp
 * (sessionId, exerciseId): người dùng tải lại trang giữa bài thì thứ tự các thẻ
 * vẫn y như cũ, không nhảy loạn.
 */
function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], seed: number): T[] {
  const rand = seededRandom(seed);
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const toChip = (o: OptionRow): Chip => ({
  id: o.id,
  label: o.label ?? "",
  audioUrl: mediaUrl(o.audio_key),
});

const toChoice = (o: OptionRow): Choice => ({
  id: o.id,
  label: o.label ?? "",
  sublabel: o.sublabel,
  imageUrl: mediaUrl(o.image_key),
  audioUrl: mediaUrl(o.audio_key),
});

const DEFAULT_INSTRUCTION: Record<ExerciseType, string> = {
  word_bank: "Viet lai bang tieng Anh",
  matching_pairs: "Chon cap tuong ung",
  picture_selection: "Chon dap an dung",
  fill_blank: "Dien tu con thieu",
};

/**
 * Bỏ mọi thứ tiết lộ đáp án trước khi gửi xuống trình duyệt.
 *
 * Chi tiết dễ bỏ sót: với word_bank, chính cột `role` là đáp án — thẻ nào
 * role='token' thì nằm trong câu đúng. Vì vậy token và distractor phải được gộp
 * chung thành một mảng `chips` rồi xáo trộn. Tương tự, matching_pairs phải bỏ
 * `pair_key` và tách hai cột ra, mỗi cột xáo riêng.
 */
export function toClientExercise(
  record: ExerciseRecord,
  seed: number,
): ClientExercise {
  const { row, options } = record;
  const base = {
    id: row.id,
    instruction: row.instruction ?? DEFAULT_INSTRUCTION[row.type],
    promptText: row.prompt_text,
    promptTranslation: row.prompt_translation,
    audioUrl: mediaUrl(row.audio_key),
    imageUrl: mediaUrl(row.image_key),
  };

  switch (row.type) {
    case "word_bank": {
      const chips = options
        .filter((o) => o.role === "token" || o.role === "distractor")
        .map(toChip);
      return { ...base, type: "word_bank", chips: shuffle(chips, seed) };
    }

    case "matching_pairs": {
      const left = options.filter((o) => o.role === "pair_left").map(toChip);
      const right = options.filter((o) => o.role === "pair_right").map(toChip);
      return {
        ...base,
        type: "matching_pairs",
        left: shuffle(left, seed),
        right: shuffle(right, seed ^ 0x9e3779b9),
      };
    }

    case "picture_selection": {
      const choices = options.filter((o) => o.role === "choice").map(toChoice);
      return { ...base, type: "picture_selection", choices: shuffle(choices, seed) };
    }

    case "fill_blank": {
      const choices = options.filter((o) => o.role === "choice").map(toChoice);
      const config = parseJson<{ blankIndex?: number }>(row.config) ?? {};
      return {
        ...base,
        type: "fill_blank",
        choices: shuffle(choices, seed),
        blankIndex: config.blankIndex ?? 1,
      };
    }
  }
}

export function parseJson<T>(value: unknown): T | null {
  if (value == null) return null;
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as T;
    } catch {
      return null;
    }
  }
  return value as T;
}

/** Hạt giống xáo trộn ổn định theo phiên + câu hỏi. */
export function shuffleSeed(sessionId: number, exerciseId: number): number {
  return (sessionId * 2654435761 + exerciseId * 40503) >>> 0;
}
