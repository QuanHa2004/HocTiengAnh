import { NextResponse } from "next/server";
import { ZodError } from "zod";

/**
 * Mã lỗi trả về cho client. Dùng mã cố định thay vì chuỗi tiếng Việt để giao
 * diện tự quyết cách hiển thị (mở modal mua tim, chuyển trang đăng nhập...).
 */
export type ApiErrorCode =
  | "BAD_REQUEST"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "VALIDATION_ERROR"
  | "NO_HEARTS"
  | "LESSON_LOCKED"
  | "SESSION_NOT_ACTIVE"
  | "SESSION_INCOMPLETE"
  | "INTERNAL_ERROR";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }

  static badRequest(message: string, details?: unknown) {
    return new ApiError(400, "BAD_REQUEST", message, details);
  }
  static unauthorized(message = "Ban can dang nhap") {
    return new ApiError(401, "UNAUTHORIZED", message);
  }
  static forbidden(message = "Khong co quyen") {
    return new ApiError(403, "FORBIDDEN", message);
  }
  static notFound(message = "Khong tim thay") {
    return new ApiError(404, "NOT_FOUND", message);
  }
  static conflict(message: string) {
    return new ApiError(409, "CONFLICT", message);
  }
}

export function ok<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

export function fail(error: ApiError): NextResponse {
  return NextResponse.json(
    { error: { code: error.code, message: error.message, details: error.details } },
    { status: error.status },
  );
}

/**
 * Bọc mọi route handler: đổi ApiError/ZodError thành JSON đúng chuẩn, và không
 * bao giờ để chi tiết lỗi hệ thống (câu SQL, tên bảng) lọt ra ngoài.
 */
export function route<Args extends unknown[]>(
  handler: (...args: Args) => Promise<NextResponse>,
) {
  return async (...args: Args): Promise<NextResponse> => {
    try {
      return await handler(...args);
    } catch (error) {
      if (error instanceof ApiError) return fail(error);

      if (error instanceof ZodError) {
        return fail(
          new ApiError(422, "VALIDATION_ERROR", "Du lieu gui len khong hop le", {
            issues: error.issues.map((i) => ({
              path: i.path.join("."),
              message: i.message,
            })),
          }),
        );
      }

      console.error("[api] loi khong luong truoc:", error);
      return fail(
        new ApiError(500, "INTERNAL_ERROR", "Loi he thong, vui long thu lai"),
      );
    }
  };
}

/** Đọc body JSON và kiểm tra bằng schema zod. */
export async function parseBody<T>(
  request: Request,
  schema: { parse: (input: unknown) => T },
): Promise<T> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw ApiError.badRequest("Body phai la JSON hop le");
  }
  return schema.parse(raw);
}

/** Đọc và kiểm tra một tham số dạng số nguyên dương trên URL. */
export function parseId(value: string, name = "id"): number {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw ApiError.badRequest(`Tham so ${name} khong hop le`);
  }
  return id;
}
