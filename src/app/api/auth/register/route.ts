import type { ResultSetHeader } from "mysql2";
import {
  clientIp,
  createSession,
  hashPassword,
  setSessionCookie,
} from "@/lib/auth";
import { queryOne, transaction, type Row } from "@/lib/db";
import { ApiError, ok, parseBody, route } from "@/lib/http";
import { ulid } from "@/lib/ulid";
import { registerSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * POST /api/auth/register
 *
 * Tạo tài khoản và đăng nhập luôn. Ba bảng users / user_stats / user_settings
 * phải được tạo trong CÙNG một transaction: thiếu hàng user_stats thì user đăng
 * nhập được nhưng không có tim, và mọi lời gọi sp_sync_hearts sau đó đều rỗng.
 */
export const POST = route(async (request: Request) => {
  const input = await parseBody(request, registerSchema);

  const existing = await queryOne<Row & { email: string; username: string }>(
    `SELECT email, username FROM users WHERE email = ? OR username = ? LIMIT 1`,
    [input.email, input.username],
  );

  if (existing) {
    throw ApiError.conflict(
      existing.email === input.email
        ? "Email da duoc dang ky"
        : "Ten dang nhap da co nguoi dung",
    );
  }

  const userId = await transaction(async (conn) => {
    const [result] = await conn.query<ResultSetHeader>(
      `INSERT INTO users
         (public_id, email, password_hash, username, display_name, timezone, current_course_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        ulid(),
        input.email,
        hashPassword(input.password),
        input.username,
        input.displayName ?? input.username,
        input.timezone ?? "Asia/Ho_Chi_Minh",
        input.courseId ?? null,
      ],
    );

    const id = result.insertId;
    await conn.query(`INSERT INTO user_stats (user_id) VALUES (?)`, [id]);
    await conn.query(`INSERT INTO user_settings (user_id) VALUES (?)`, [id]);

    if (input.courseId) {
      await conn.query(
        `INSERT INTO user_courses (user_id, course_id) VALUES (?, ?)`,
        [id, input.courseId],
      );
    }

    return id;
  });

  const session = await createSession(userId, {
    ip: clientIp(request),
    userAgent: request.headers.get("user-agent"),
  });

  const user = await queryOne<Row>(
    `SELECT u.public_id, u.email, u.username, u.display_name, u.timezone,
            u.current_course_id, s.hearts, s.max_hearts, s.total_xp, s.current_streak
       FROM users u JOIN user_stats s ON s.user_id = u.id
      WHERE u.id = ? LIMIT 1`,
    [userId],
  );

  const response = ok({ user }, 201);
  setSessionCookie(response, session);
  return response;
});
