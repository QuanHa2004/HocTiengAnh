import type { ResultSetHeader } from "mysql2";
import { requireEditor } from "@/lib/auth";
import { queryOne, transaction, type Row } from "@/lib/db";
import { ok, parseBody, route } from "@/lib/http";
import { createUnitSchema } from "@/lib/adminValidation";
import { assertFound, bumpCourseVersion, nextPosition } from "@/lib/adminContent";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/units — thêm một phần vào cuối chặng.
 *
 * `units.course_id` là cột phi chuẩn hoá (đã có sections.course_id) nên phải
 * suy ra từ chặng cha, không nhận từ client — nếu client gửi sai, bài luyện tập
 * lọc theo course_id sẽ bốc nhầm câu của khoá khác.
 */
export const POST = route(async (request: Request) => {
  await requireEditor();
  const input = await parseBody(request, createUnitSchema);

  const section = assertFound(
    await queryOne<Row & { course_id: number }>(
      `SELECT course_id FROM sections WHERE id = ?`,
      [input.sectionId],
    ),
    "chang hoc",
  );

  const id = await transaction(async (conn) => {
    const position = await nextPosition(conn, "units", "section_id", input.sectionId);

    const [result] = await conn.query<ResultSetHeader>(
      `INSERT INTO units
         (course_id, section_id, position, title, description, color_hex, lesson_count, is_published)
       VALUES (?,?,?,?,?,?,0,?)`,
      [
        section.course_id,
        input.sectionId,
        position,
        input.title,
        input.description ?? null,
        input.colorHex ?? "#58CC02",
        input.isPublished ? 1 : 0,
      ],
    );

    await bumpCourseVersion(conn, section.course_id);
    return result.insertId;
  });

  return ok({ id }, 201);
});
