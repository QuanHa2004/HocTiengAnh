import { requireUser } from "@/lib/auth";
import { execute, queryOne, type Row } from "@/lib/db";
import { ApiError, ok, parseBody, parseId, route } from "@/lib/http";
import { ensureEnrolled } from "@/lib/learning";
import { enrollSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** POST /api/courses/:courseId/enroll — ghi danh (idempotent). */
export const POST = route(
  async (request: Request, ctx: { params: Promise<{ courseId: string }> }) => {
    const user = await requireUser();
    const { courseId: raw } = await ctx.params;
    const courseId = parseId(raw, "courseId");

    const input = await parseBody(request, enrollSchema).catch(() => ({
      setAsCurrent: true,
    }));

    const course = await queryOne<Row & { id: number }>(
      `SELECT id FROM courses WHERE id = ? AND status = 'published' LIMIT 1`,
      [courseId],
    );
    if (!course) throw ApiError.notFound("Khoa hoc khong ton tai");

    await ensureEnrolled(user.id, courseId);

    if (input.setAsCurrent !== false) {
      await execute(`UPDATE users SET current_course_id = ? WHERE id = ?`, [
        courseId,
        user.id,
      ]);
    }

    return ok({ courseId, enrolled: true });
  },
);
