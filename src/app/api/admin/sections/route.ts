import type { ResultSetHeader } from "mysql2";
import { requireEditor } from "@/lib/auth";
import { transaction } from "@/lib/db";
import { ok, parseBody, route } from "@/lib/http";
import { createSectionSchema } from "@/lib/adminValidation";
import { bumpCourseVersion, nextPosition } from "@/lib/adminContent";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/sections — thêm một chặng vào cuối khoá học.
 *
 * `position` do server tự tính (max + 1) chứ không nhận từ client: hai người
 * soạn bấm "thêm chặng" cùng lúc mà client tự đoán số thứ tự thì sẽ đụng UNIQUE
 * (course_id, position). Tính trong transaction thì hàng thứ hai phải chờ.
 */
export const POST = route(async (request: Request) => {
  await requireEditor();
  const input = await parseBody(request, createSectionSchema);

  const id = await transaction(async (conn) => {
    const position = await nextPosition(conn, "sections", "course_id", input.courseId);

    const [result] = await conn.query<ResultSetHeader>(
      `INSERT INTO sections (course_id, position, title, subtitle, color_hex, is_published)
       VALUES (?,?,?,?,?,?)`,
      [
        input.courseId,
        position,
        input.title,
        input.subtitle ?? null,
        input.colorHex ?? "#58CC02",
        input.isPublished ? 1 : 0,
      ],
    );

    await bumpCourseVersion(conn, input.courseId);
    return result.insertId;
  });

  return ok({ id }, 201);
});
