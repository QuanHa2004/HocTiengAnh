import { requireUser } from "@/lib/auth";
import { getHeartsState } from "@/lib/hearts";
import { ok, parseId, route } from "@/lib/http";
import { loadOwnedSession } from "@/lib/learning";
import { buildSessionPayload } from "@/lib/sessionPayload";

export const dynamic = "force-dynamic";

/** GET /api/sessions/:sessionId — tải lại toàn bộ phiên (dùng khi refresh trang). */
export const GET = route(
  async (_request: Request, ctx: { params: Promise<{ sessionId: string }> }) => {
    const user = await requireUser();
    const { sessionId: raw } = await ctx.params;
    const session = await loadOwnedSession(parseId(raw, "sessionId"), user.id);

    return ok({
      ...(await buildSessionPayload(session)),
      hearts: await getHeartsState(user.id),
    });
  },
);
