import { requireUser } from "@/lib/auth";
import { execute, queryOne, type Row } from "@/lib/db";
import { ApiError, ok, parseBody, route } from "@/lib/http";
import { ensureEnrolled } from "@/lib/learning";
import { updateProfileSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** PATCH /api/me — cập nhật hồ sơ, múi giờ, khoá học đang học, mục tiêu XP ngày. */
export const PATCH = route(async (request: Request) => {
  const user = await requireUser();
  const input = await parseBody(request, updateProfileSchema);

  const userCols: Record<string, unknown> = {};
  if (input.displayName !== undefined) userCols.display_name = input.displayName;
  if (input.avatarUrl !== undefined) userCols.avatar_url = input.avatarUrl;
  if (input.timezone !== undefined) userCols.timezone = input.timezone;

  if (input.currentCourseId !== undefined) {
    if (input.currentCourseId !== null) {
      const course = await queryOne<Row & { id: number }>(
        `SELECT id FROM courses WHERE id = ? AND status = 'published' LIMIT 1`,
        [input.currentCourseId],
      );
      if (!course) throw ApiError.notFound("Khoa hoc khong ton tai");
      // Đổi khoá học thì ghi danh luôn, tránh trạng thái "đang học khoá chưa ghi danh"
      await ensureEnrolled(user.id, input.currentCourseId);
    }
    userCols.current_course_id = input.currentCourseId;
  }

  const keys = Object.keys(userCols);
  if (keys.length > 0) {
    await execute(
      `UPDATE users SET ${keys.map((k) => `${k} = ?`).join(", ")} WHERE id = ?`,
      [...keys.map((k) => userCols[k]), user.id],
    );
  }

  if (input.dailyXpGoal !== undefined) {
    await execute(`UPDATE user_stats SET daily_xp_goal = ? WHERE user_id = ?`, [
      input.dailyXpGoal,
      user.id,
    ]);
  }

  const row = await queryOne<Row>(
    `SELECT u.public_id, u.email, u.username, u.display_name, u.avatar_url,
            u.timezone, u.locale, u.current_course_id, s.daily_xp_goal
       FROM users u JOIN user_stats s ON s.user_id = u.id
      WHERE u.id = ? LIMIT 1`,
    [user.id],
  );

  return ok({ user: row });
});
