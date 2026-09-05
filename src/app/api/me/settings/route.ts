import { requireUser } from "@/lib/auth";
import { execute, queryOne, type Row } from "@/lib/db";
import { ok, parseBody, route } from "@/lib/http";
import { updateSettingsSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

interface SettingsRow extends Row {
  sound_effects: number;
  haptic_feedback: number;
  animations: number;
  theme: "system" | "light" | "dark";
  reminder_enabled: number;
  reminder_time: string;
}

const present = (row: SettingsRow) => ({
  soundEffects: row.sound_effects === 1,
  hapticFeedback: row.haptic_feedback === 1,
  animations: row.animations === 1,
  theme: row.theme,
  reminderEnabled: row.reminder_enabled === 1,
  reminderTime: row.reminder_time,
});

export const GET = route(async () => {
  const user = await requireUser();
  const row = await queryOne<SettingsRow>(
    `SELECT sound_effects, haptic_feedback, animations, theme,
            reminder_enabled, reminder_time
       FROM user_settings WHERE user_id = ? LIMIT 1`,
    [user.id],
  );

  // Hàng settings luôn được tạo lúc đăng ký; nếu thiếu (dữ liệu cũ) thì trả mặc định.
  if (!row) {
    return ok({
      settings: {
        soundEffects: true,
        hapticFeedback: true,
        animations: true,
        theme: "system",
        reminderEnabled: true,
        reminderTime: "20:00:00",
      },
    });
  }

  return ok({ settings: present(row) });
});

/** PATCH /api/me/settings — cập nhật từng phần, chỉ ghi các trường được gửi. */
export const PATCH = route(async (request: Request) => {
  const user = await requireUser();
  const input = await parseBody(request, updateSettingsSchema);

  const columns: Record<string, unknown> = {};
  if (input.soundEffects !== undefined) columns.sound_effects = input.soundEffects ? 1 : 0;
  if (input.hapticFeedback !== undefined) columns.haptic_feedback = input.hapticFeedback ? 1 : 0;
  if (input.animations !== undefined) columns.animations = input.animations ? 1 : 0;
  if (input.theme !== undefined) columns.theme = input.theme;
  if (input.reminderEnabled !== undefined) columns.reminder_enabled = input.reminderEnabled ? 1 : 0;
  if (input.reminderTime !== undefined) {
    columns.reminder_time =
      input.reminderTime.length === 5 ? `${input.reminderTime}:00` : input.reminderTime;
  }

  const keys = Object.keys(columns);
  if (keys.length > 0) {
    // Tên cột lấy từ danh sách cố định ở trên, không phải từ input của người dùng.
    await execute(
      `INSERT INTO user_settings (user_id, ${keys.join(", ")})
       VALUES (?${", ?".repeat(keys.length)})
       ON DUPLICATE KEY UPDATE ${keys.map((k) => `${k} = VALUES(${k})`).join(", ")}`,
      [user.id, ...keys.map((k) => columns[k])],
    );
  }

  const row = await queryOne<SettingsRow>(
    `SELECT sound_effects, haptic_feedback, animations, theme,
            reminder_enabled, reminder_time
       FROM user_settings WHERE user_id = ? LIMIT 1`,
    [user.id],
  );

  return ok({ settings: row ? present(row) : null });
});
