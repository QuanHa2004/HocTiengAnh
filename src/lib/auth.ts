import { randomBytes, scryptSync, timingSafeEqual, createHash } from "node:crypto";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { execute, queryOne, type Row } from "@/lib/db";
import { ApiError } from "@/lib/http";

export const SESSION_COOKIE = "ht_session";
const SESSION_TTL_DAYS = Number(process.env.SESSION_TTL_DAYS ?? 30);

/* -------------------------------------------------------------------------- */
/* Mật khẩu                                                                    */
/* -------------------------------------------------------------------------- */

// scrypt có sẵn trong Node, không cần thư viện ngoài và là KDF được OWASP khuyến
// nghị. Tham số theo mức "interactive": N=2^15, r=8, p=1.
const SCRYPT_N = 32768;
const SCRYPT_r = 8;
const SCRYPT_p = 1;
const KEY_LEN = 64;

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password.normalize("NFKC"), salt, KEY_LEN, {
    N: SCRYPT_N,
    r: SCRYPT_r,
    p: SCRYPT_p,
    maxmem: 128 * SCRYPT_N * SCRYPT_r * 2,
  });
  return `scrypt$${SCRYPT_N}$${SCRYPT_r}$${SCRYPT_p}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export function verifyPassword(password: string, stored: string | null): boolean {
  if (!stored) return false;
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;

  const [, n, r, p, saltB64, hashB64] = parts;
  const salt = Buffer.from(saltB64, "base64");
  const expected = Buffer.from(hashB64, "base64");

  const actual = scryptSync(password.normalize("NFKC"), salt, expected.length, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
    maxmem: 128 * Number(n) * Number(r) * 2,
  });

  // timingSafeEqual ném lỗi nếu độ dài khác nhau -> kiểm tra trước
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/* -------------------------------------------------------------------------- */
/* Phiên đăng nhập                                                             */
/* -------------------------------------------------------------------------- */

/**
 * Cookie chứa token gốc; database chỉ lưu SHA-256 của token.
 * Ai đọc được bảng auth_sessions cũng không mạo danh được ai — giống cách xử lý
 * mật khẩu, và là lý do cột session_token được khai báo CHAR(64).
 */
function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export interface SessionInfo {
  token: string;
  expiresAt: Date;
}

export async function createSession(
  userId: number,
  meta: { ip?: string | null; userAgent?: string | null } = {},
): Promise<SessionInfo> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 86_400_000);

  await execute(
    `INSERT INTO auth_sessions (session_token, user_id, expires_at, ip_address, user_agent)
     VALUES (?, ?, ?, ?, ?)`,
    [
      hashToken(token),
      userId,
      expiresAt,
      meta.ip ? tryInetAton(meta.ip) : null,
      meta.userAgent?.slice(0, 255) ?? null,
    ],
  );

  return { token, expiresAt };
}

function tryInetAton(ip: string): Buffer | null {
  // Lưu IP dạng nhị phân 16 byte thay vì chuỗi. Địa chỉ lạ thì bỏ qua, không
  // để việc ghi log làm hỏng luồng đăng nhập.
  const v4 = ip.split(".");
  if (v4.length === 4 && v4.every((p) => /^\d{1,3}$/.test(p) && Number(p) < 256)) {
    return Buffer.from(v4.map(Number));
  }
  return null;
}

export function setSessionCookie(response: NextResponse, session: SessionInfo) {
  response.cookies.set({
    name: SESSION_COOKIE,
    value: session.token,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: session.expiresAt,
  });
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set({
    name: SESSION_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function destroySession(token: string): Promise<void> {
  await execute(`DELETE FROM auth_sessions WHERE session_token = ?`, [
    hashToken(token),
  ]);
}

/* -------------------------------------------------------------------------- */
/* Người dùng hiện tại                                                         */
/* -------------------------------------------------------------------------- */

export interface AuthUser extends Row {
  id: number;
  public_id: string;
  email: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  timezone: string;
  locale: string;
  role: "learner" | "editor" | "admin";
  current_course_id: number | null;
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  return queryOne<AuthUser>(
    `SELECT u.id, u.public_id, u.email, u.username, u.display_name, u.avatar_url,
            u.timezone, u.locale, u.role, u.current_course_id
       FROM auth_sessions s
       JOIN users u ON u.id = s.user_id
      WHERE s.session_token = ?
        AND s.expires_at > NOW()
        AND u.status = 'active'
      LIMIT 1`,
    [hashToken(token)],
  );
}

/** Dùng ở mọi route cần đăng nhập. Ném 401 nếu chưa đăng nhập. */
export async function requireUser(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) throw ApiError.unauthorized();
  return user;
}

/** Lấy IP client từ header của proxy (Vercel, Nginx). */
export function clientIp(request: Request): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip");
}

/** Vai trò được phép sửa nội dung khoá học. */
export const CONTENT_ROLES = ["editor", "admin"] as const;
export type Role = AuthUser["role"];

export function canEditContent(role: Role): boolean {
  return role === "editor" || role === "admin";
}

/**
 * Dùng ở mọi route quản trị nội dung. Ném 401 nếu chưa đăng nhập, 403 nếu
 * đăng nhập rồi nhưng chỉ là học viên.
 *
 * Phân biệt 401/403 là cố ý: giao diện thấy 401 thì đưa về trang đăng nhập,
 * thấy 403 thì hiện thông báo "không đủ quyền" — hai hành vi khác hẳn nhau.
 */
export async function requireEditor(): Promise<AuthUser> {
  const user = await requireUser();
  if (!canEditContent(user.role)) {
    throw ApiError.forbidden("Chuc nang nay danh cho quan tri vien");
  }
  return user;
}
