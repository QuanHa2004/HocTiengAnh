import { getCurrentUser } from "@/lib/auth";
import { ok, route } from "@/lib/http";

export const dynamic = "force-dynamic";

/**
 * GET /api/auth/me — ai đang đăng nhập.
 * Trả 200 với user = null thay vì 401, để client kiểm tra trạng thái đăng nhập
 * mà không phải bắt lỗi.
 */
export const GET = route(async () => {
  const user = await getCurrentUser();

  if (!user) return ok({ user: null });

  return ok({
    user: {
      publicId: user.public_id,
      email: user.email,
      username: user.username,
      displayName: user.display_name,
      avatarUrl: user.avatar_url,
      timezone: user.timezone,
      locale: user.locale,
      role: user.role,
      currentCourseId: user.current_course_id,
    },
  });
});
