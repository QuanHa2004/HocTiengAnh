import { requireUser } from "@/lib/auth";
import { execute } from "@/lib/db";
import { ok, parseId, route } from "@/lib/http";
import { loadOwnedSession } from "@/lib/learning";

export const dynamic = "force-dynamic";

/**
 * POST /api/sessions/:sessionId/abandon — người dùng bấm dấu X thoát bài.
 * Đánh dấu bỏ dở ngay thay vì chờ job đêm dọn, để lần vào lại không bị hỏi
 * "khôi phục bài đang dở?" một cách vô nghĩa.
 */
export const POST = route(
  async (_request: Request, ctx: { params: Promise<{ sessionId: string }> }) => {
    const user = await requireUser();
    const { sessionId: raw } = await ctx.params;
    const session = await loadOwnedSession(parseId(raw, "sessionId"), user.id);

    if (session.state === "active") {
      await execute(
        `UPDATE lesson_sessions SET state = 'abandoned' WHERE id = ? AND state = 'active'`,
        [session.id],
      );
    }

    return ok({ sessionId: session.id, state: "abandoned" });
  },
);
