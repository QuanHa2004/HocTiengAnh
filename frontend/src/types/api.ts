/** Các dạng bài tập bản tối giản hỗ trợ. */
export type ExerciseType =
  | "word_bank"
  | "matching_pairs"
  | "picture_selection"
  | "fill_blank";

export type GraderType =
  | "exact"
  | "normalized"
  | "token_order"
  | "set_match"
  | "choice";

export type SessionMode = "lesson" | "practice" | "unit_test";
export type SessionState = "active" | "completed" | "abandoned" | "failed";
export type LessonNodeStatus = "completed" | "active" | "locked";

/* -------------------------------------------------------------------------- */
/* Dữ liệu gửi xuống client                                                    */
/*                                                                            */
/* Không bao giờ chứa is_correct / correct_answer / pair_key. Client chỉ nhận  */
/* id của các lựa chọn; server tra ngược id đó khi chấm.                        */
/* -------------------------------------------------------------------------- */

export interface Chip {
  id: number;
  label: string;
  audioUrl: string | null;
}

export interface Choice {
  id: number;
  label: string;
  sublabel: string | null;
  imageUrl: string | null;
  audioUrl: string | null;
}

interface ExerciseBase {
  id: number;
  instruction: string;
  promptText: string | null;
  promptTranslation: string | null;
  audioUrl: string | null;
  imageUrl: string | null;
}

export type ClientExercise =
  | (ExerciseBase & { type: "word_bank"; chips: Chip[] })
  | (ExerciseBase & { type: "matching_pairs"; left: Chip[]; right: Chip[] })
  | (ExerciseBase & { type: "picture_selection"; choices: Choice[] })
  | (ExerciseBase & {
      type: "fill_blank";
      choices: Choice[];
      blankIndex: number;
    });

/** Đáp án client gửi lên. Mỗi dạng bài dùng một trường khác nhau. */
export interface ClientAnswer {
  /** picture_selection, fill_blank: 1 id. word_bank: dãy id theo thứ tự user xếp. */
  optionIds?: number[];
  /** matching_pairs: các cặp [idBenTrai, idBenPhai]. */
  pairs?: [number, number][];
  /** Dành cho dạng gõ tự do (chưa dùng ở bản tối giản). */
  text?: string;
}

export interface SessionSummary {
  id: number;
  mode: SessionMode;
  state: SessionState;
  lessonId: number | null;
  totalExercises: number;
  correctCount: number;
  wrongCount: number;
  startedAt: string;
}

export interface HeartsState {
  hearts: number;
  maxHearts: number;
  /** Giây còn lại tới khi hồi thêm 1 tim; null khi đã đầy. */
  secondsToNextHeart: number | null;
  nextHeartAt: string | null;
}

export interface LessonNode {
  lessonId: number;
  position: number;
  title: string;
  lessonType: "lesson" | "unit_test";
  xpReward: number;
  status: LessonNodeStatus;
  bestAccuracy: number;
  timesCompleted: number;
}

export interface UnitNode {
  unitId: number;
  position: number;
  title: string;
  description: string | null;
  colorHex: string;
  lessonCount: number;
  lessonsCompleted: number;
  isCompleted: boolean;
  lessons: LessonNode[];
}

export interface SectionNode {
  sectionId: number;
  position: number;
  title: string;
  subtitle: string | null;
  colorHex: string;
  units: UnitNode[];
}

/* -------------------------------------------------------------------------- */
/* Người dùng & chỉ số header                                                  */
/* -------------------------------------------------------------------------- */

export type Role = "learner" | "editor" | "admin";

/** GET /api/auth/me */
export interface AuthUser {
  publicId: string;
  email: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  timezone: string;
  locale: string;
  role: Role;
  currentCourseId: number | null;
}

/** GET /api/me/stats — cờ, tim, XP, streak, mục tiêu ngày. */
export interface HeaderStats {
  user: { username: string; displayName: string | null; avatarUrl: string | null; timezone: string };
  course: { id: number; title: string | null; flag: string | null } | null;
  hearts: HeartsState;
  xp: { total: number; level: number; today: number; dailyGoal: number; goalMet: boolean };
  streak: {
    current: number;
    longest: number;
    lastActivityDate: string | null;
    activeToday: boolean;
  };
}
