import { z } from "zod";

/**
 * Schema cho khu vực quản trị nội dung.
 *
 * Tách khỏi src/lib/validation.ts (dành cho học viên) vì hai nhóm này có vòng
 * đời khác nhau: schema học viên gắn với hợp đồng API công khai, còn schema ở
 * đây thay đổi mỗi lần thêm dạng bài mới.
 */

const title = z.string().trim().min(1, "Không được để trống").max(120);
const shortText = z.string().trim().max(255);
const hexColor = z
  .string()
  .regex(/^#[0-9A-Fa-f]{6}$/, "Mã màu phải dạng #RRGGBB");

/* -------------------------------------------------------------------------- */
/* Khoá học / chặng / phần / bài                                              */
/* -------------------------------------------------------------------------- */

export const createCourseSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(3)
    .max(64)
    .regex(/^[a-z0-9-]+$/, "Chỉ dùng chữ thường, số và dấu gạch ngang"),
  title,
  description: z.string().trim().max(500).optional(),
  fromLanguageId: z.number().int().positive(),
  learningLanguageId: z.number().int().positive(),
  status: z.enum(["draft", "published", "archived"]).optional(),
});

export const updateCourseSchema = z
  .object({
    title,
    description: z.string().trim().max(500).nullable(),
    status: z.enum(["draft", "published", "archived"]),
    position: z.number().int().min(0).max(999),
  })
  .partial();

export const createSectionSchema = z.object({
  courseId: z.number().int().positive(),
  title,
  subtitle: shortText.optional(),
  colorHex: hexColor.optional(),
  isPublished: z.boolean().optional(),
});

export const updateSectionSchema = z
  .object({
    title,
    subtitle: shortText.nullable(),
    colorHex: hexColor,
    isPublished: z.boolean(),
    position: z.number().int().min(1).max(999),
  })
  .partial();

export const createUnitSchema = z.object({
  sectionId: z.number().int().positive(),
  title,
  description: shortText.optional(),
  colorHex: hexColor.optional(),
  isPublished: z.boolean().optional(),
});

export const updateUnitSchema = z
  .object({
    title,
    description: shortText.nullable(),
    colorHex: hexColor,
    isPublished: z.boolean(),
    position: z.number().int().min(1).max(999),
  })
  .partial();

export const createLessonSchema = z.object({
  unitId: z.number().int().positive(),
  title: z.string().trim().max(120).optional(),
  lessonType: z.enum(["lesson", "unit_test"]).optional(),
  xpReward: z.number().int().min(1).max(100).optional(),
  isPublished: z.boolean().optional(),
});

export const updateLessonSchema = z
  .object({
    title: z.string().trim().max(120).nullable(),
    lessonType: z.enum(["lesson", "unit_test"]),
    xpReward: z.number().int().min(1).max(100),
    isPublished: z.boolean(),
    position: z.number().int().min(1).max(999),
  })
  .partial();

/** Đặt lại TOÀN BỘ danh sách câu hỏi của một bài, theo đúng thứ tự gửi lên. */
export const setLessonExercisesSchema = z.object({
  exerciseIds: z.array(z.number().int().positive()).max(30),
});

/* -------------------------------------------------------------------------- */
/* Câu hỏi                                                                     */
/* -------------------------------------------------------------------------- */

const exerciseBase = {
  courseId: z.number().int().positive(),
  promptTranslation: z.string().trim().max(500).nullish(),
  instruction: z.string().trim().max(150).nullish(),
  explanation: z.string().trim().max(500).nullish(),
  difficulty: z.number().int().min(1).max(5).optional(),
  isActive: z.boolean().optional(),
};

const label = z.string().trim().min(1, "Không được để trống").max(255);

/**
 * Không cho hai lựa chọn trùng chữ: người học không phân biệt được.
 * So sánh không phân biệt hoa/thường — với lựa chọn thì "Is" và "is" chỉ gây rối.
 */
const noDuplicates = (values: string[]) =>
  new Set(values.map((v) => v.toLowerCase())).size === values.length;

/**
 * Riêng thẻ từ của word_bank thì so sánh CÓ phân biệt hoa/thường.
 *
 * Hiểm hoạ thật là hai thẻ đọc y hệt nhau: chấm bài so theo id của thẻ, nên
 * người học bấm đúng vẫn có thể bị chấm sai. Còn "The" và "the" thì người học
 * nhìn thấy chữ hoa và phân biệt được — và câu "The shop is on the left" cần
 * đúng hai thẻ đó. Gộp chung một luật sẽ cấm mất những câu hoàn toàn hợp lệ.
 */
const noExactDuplicates = (values: string[]) => new Set(values).size === values.length;

const wordBankSchema = z.object({
  ...exerciseBase,
  type: z.literal("word_bank"),
  promptText: z.string().trim().min(1, "Cần có câu tiếng Việt cần dịch").max(500),
  /**
   * Thứ tự phần tử trong mảng này CHÍNH LÀ đáp án. Chấm bài so theo id của
   * từng thẻ nên hai thẻ trùng chữ sẽ khiến người học bấm đúng mà vẫn bị
   * chấm sai — chặn ngay từ đây.
   */
  tokens: z.array(label).min(2, "Cần ít nhất 2 thẻ").max(12),
  distractors: z.array(label).max(8).default([]),
});

const matchingPairsSchema = z.object({
  ...exerciseBase,
  type: z.literal("matching_pairs"),
  pairs: z
    .array(z.object({ left: label, right: label }))
    .min(3, "Cần ít nhất 3 cặp")
    .max(6, "Tối đa 6 cặp cho vừa màn hình điện thoại"),
});

const pictureSelectionSchema = z.object({
  ...exerciseBase,
  type: z.literal("picture_selection"),
  promptText: z.string().trim().min(1, "Cần có từ tiếng Việt cần hỏi").max(500),
  choices: z
    .array(
      z.object({
        label,
        imageAssetId: z.number().int().positive("Mỗi lựa chọn phải có ảnh"),
        isCorrect: z.boolean(),
      }),
    )
    .min(2)
    .max(4),
});

const fillBlankSchema = z.object({
  ...exerciseBase,
  type: z.literal("fill_blank"),
  promptText: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .refine((s) => s.includes("___"), 'Câu phải chứa "___" đánh dấu chỗ trống'),
  choices: z
    .array(z.object({ label, isCorrect: z.boolean() }))
    .min(2)
    .max(4),
});

/**
 * Kiểm tra chéo — những ràng buộc không diễn đạt được bằng schema đơn lẻ.
 * Thà chặn ở đây còn hơn để một câu hỏi không thể trả lời đúng lọt vào bài học.
 */
export const exerciseSchema = z
  .discriminatedUnion("type", [
    wordBankSchema,
    matchingPairsSchema,
    pictureSelectionSchema,
    fillBlankSchema,
  ])
  .superRefine((input, ctx) => {
    if (input.type === "word_bank") {
      if (!noExactDuplicates([...input.tokens, ...input.distractors])) {
        ctx.addIssue({
          code: "custom",
          path: ["tokens"],
          message: "Hai thẻ từ không được giống hệt nhau (kể cả thẻ nhiễu)",
        });
      }
    }

    if (input.type === "matching_pairs") {
      if (!noDuplicates(input.pairs.map((p) => p.left))) {
        ctx.addIssue({ code: "custom", path: ["pairs"], message: "Cột trái bị trùng" });
      }
      if (!noDuplicates(input.pairs.map((p) => p.right))) {
        ctx.addIssue({ code: "custom", path: ["pairs"], message: "Cột phải bị trùng" });
      }
    }

    if (input.type === "picture_selection" || input.type === "fill_blank") {
      const correct = input.choices.filter((c) => c.isCorrect).length;
      if (correct !== 1) {
        ctx.addIssue({
          code: "custom",
          path: ["choices"],
          message: "Phải có đúng 1 đáp án đúng",
        });
      }
      if (!noDuplicates(input.choices.map((c) => c.label))) {
        ctx.addIssue({ code: "custom", path: ["choices"], message: "Các lựa chọn bị trùng" });
      }
    }
  });

export type ExerciseInput = z.infer<typeof exerciseSchema>;
export type CreateCourseInput = z.infer<typeof createCourseSchema>;
