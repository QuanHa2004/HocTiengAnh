import { cookies } from "next/headers";
import { SESSION_COOKIE, clearSessionCookie, destroySession } from "@/lib/auth";
import { ok, route } from "@/lib/http";

export const dynamic = "force-dynamic";

/** POST /api/auth/logout — xoá phiên ở cả cookie lẫn database. */
export const POST = route(async () => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;

  // Xoá hàng trong auth_sessions chứ không chỉ xoá cookie: người dùng bấm
  // "dang xuat" ở máy công cộng phải vô hiệu hoá được token đã phát ra.
  if (token) await destroySession(token);

  const response = ok({ success: true });
  clearSessionCookie(response);
  return response;
});
