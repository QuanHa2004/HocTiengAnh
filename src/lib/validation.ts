import { z } from "zod";
import { isValidTimeZone } from "@/lib/datetime";

const username = z
  .string()
  .trim()
  .min(3, "Ten dang nhap toi thieu 3 ky tu")
  .max(32, "Ten dang nhap toi da 32 ky tu")
  .regex(/^[a-zA-Z0-9_.]+$/, "Chi dung chu, so, dau gach duoi va dau cham");

const password = z
  .string()
  .min(8, "Mat khau toi thieu 8 ky tu")
  .max(128, "Mat khau toi da 128 ky tu");

const timezone = z
  .string()
  .refine(isValidTimeZone, "Mui gio khong hop le");

export const registerSchema = z.object({
  email: z.email("Email khong hop le"),
  password,
  username,
  displayName: z.string().trim().min(1).max(64).optional(),
  timezone: timezone.optional(),
  courseId: z.number().int().positive().optional(),
});

export const loginSchema = z.object({
  // Cho phép đăng nhập bằng email hoặc tên đăng nhập
  identifier: z.string().trim().min(3).max(255),
  password: z.string().min(1).max(128),
});

export const updateProfileSchema = z
  .object({
    displayName: z.string().trim().min(1).max(64).nullable(),
    avatarUrl: z.url().max(512).nullable(),
    timezone,
    currentCourseId: z.number().int().positive().nullable(),
    dailyXpGoal: z.number().int().min(10).max(200),
  })
  .partial();

export const updateSettingsSchema = z
  .object({
    soundEffects: z.boolean(),
    hapticFeedback: z.boolean(),
    animations: z.boolean(),
    theme: z.enum(["system", "light", "dark"]),
    reminderEnabled: z.boolean(),
    reminderTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Dinh dang HH:MM"),
  })
  .partial();

export const startSessionSchema = z.object({
  /**
   * UUID do client sinh khi bắt đầu bài. Gửi lại cùng key khi mạng chập chờn
   * thì server trả về đúng phiên cũ thay vì tạo phiên mới.
   */
  idempotencyKey: z.uuid("idempotencyKey phai la UUID"),
});

export const startPracticeSchema = z.object({
  idempotencyKey: z.uuid("idempotencyKey phai la UUID"),
  courseId: z.number().int().positive().optional(),
  exerciseCount: z.number().int().min(3).max(20).optional(),
});

export const answerSchema = z.object({
  exerciseId: z.number().int().positive(),
  answer: z
    .object({
      optionIds: z.array(z.number().int().positive()).max(32).optional(),
      pairs: z
        .array(z.tuple([z.number().int().positive(), z.number().int().positive()]))
        .max(16)
        .optional(),
      text: z.string().max(500).optional(),
    })
    .refine(
      (a) => a.optionIds != null || a.pairs != null || a.text != null,
      "Phai gui optionIds, pairs hoac text",
    ),
  timeMs: z.number().int().min(0).max(600_000).optional(),
});

export const enrollSchema = z.object({
  setAsCurrent: z.boolean().optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type AnswerInput = z.infer<typeof answerSchema>;
