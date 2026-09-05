import {
  clientIp,
  createSession,
  hashPassword,
  setSessionCookie,
  verifyPassword,
} from "@/lib/auth";
import { queryOne, type Row } from "@/lib/db";
import { ApiError, ok, parseBody, route } from "@/lib/http";
import { loginSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

interface LoginRow extends Row {
  id: number;
  public_id: string;
  email: string;
  username: string;
  display_name: string | null;
  password_hash: string | null;
  status: string;
  timezone: string;
  current_course_id: number | null;
}

// Băm một mật khẩu giả khi không tìm thấy tài khoản, để thời gian phản hồi của
// "email không tồn tại" và "sai mật khẩu" như nhau. Nếu bỏ bước này, kẻ tấn công
// đo thời gian phản hồi là dò được email nào đã đăng ký.
const DUMMY_HASH = hashPassword("khong-bao-gio-trung-mat-khau-that");

/** POST /api/auth/login — đăng nhập bằng email hoặc tên đăng nhập. */
export const POST = route(async (request: Request) => {
  const input = await parseBody(request, loginSchema);

  const user = await queryOne<LoginRow>(
    `SELECT id, public_id, email, username, display_name, password_hash, status,
            timezone, current_course_id
       FROM users
      WHERE email = ? OR username = ?
      LIMIT 1`,
    [input.identifier, input.identifier],
  );

  const valid = user
    ? verifyPassword(input.password, user.password_hash)
    : verifyPassword(input.password, DUMMY_HASH) && false;

  if (!user || !valid) {
    throw ApiError.unauthorized("Sai tai khoan hoac mat khau");
  }

  if (user.status !== "active") {
    throw ApiError.forbidden("Tai khoan da bi khoa");
  }

  const session = await createSession(user.id, {
    ip: clientIp(request),
    userAgent: request.headers.get("user-agent"),
  });

  const response = ok({
    user: {
      publicId: user.public_id,
      email: user.email,
      username: user.username,
      displayName: user.display_name,
      timezone: user.timezone,
      currentCourseId: user.current_course_id,
    },
  });
  setSessionCookie(response, session);
  return response;
});
