import { requireUser } from "@/lib/auth";
import { ok, route } from "@/lib/http";
import { getHeaderStats } from "@/lib/stats";

export const dynamic = "force-dynamic";

/**
 * GET /api/me/stats — mọi thứ sticky header cần: cờ, tim, XP, streak, mục tiêu.
 * Logic nằm ở getHeaderStats() để layout (Server Component) dùng chung, không
 * phải tự gọi HTTP vào chính mình.
 */
export const GET = route(async () => {
  const user = await requireUser();
  return ok(await getHeaderStats(user));
});
