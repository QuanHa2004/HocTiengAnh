import { requireEditor } from "@/lib/auth";
import { queryOne, transaction, type Row } from "@/lib/db";
import { ApiError, ok, parseBody, parseId, route } from "@/lib/http";
import { updateSectionSchema } from "@/lib/adminValidation";
import { assertFound, buildUpdate, bumpCourseVersion } from "@/lib/adminContent";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ sectionId: string }> };

interface SectionRow extends Row {
  id: number;
  course_id: number;
}

async function loadSection(sectionId: number): Promise<SectionRow> {
  return assertFound(
    await queryOne<SectionRow>(`SELECT id, course_id FROM sections WHERE id = ?`, [sectionId]),
    "chang hoc",
  );
}

export const PATCH = route(async (request: Request, { params }: Params) => {
  await requireEditor();
  const sectionId = parseId((await params).sectionId, "sectionId");
  const input = await parseBody(request, updateSectionSchema);
  const section = await loadSection(sectionId);

  const { setSql, params: values } = buildUpdate(input, {
    title: "title",
    subtitle: "subtitle",
    colorHex: "color_hex",
    isPublished: "is_published",
    position: "position",
  });

  await transaction(async (conn) => {
    await conn.query(`UPDATE sections SET ${setSql} WHERE id = ?`, [...values, sectionId]);
    await bumpCourseVersion(conn, section.course_id);
  });

  return ok({ updated: true });
});

/**
 * DELETE /api/admin/sections/:id — xoá chặng và mọi thứ bên trong.
 *
 * Chặn lại nếu đã có học viên làm bài trong chặng này: khoá ngoại để CASCADE
 * nên xoá đi là mất luôn tiến độ của họ. Ẩn chặng (is_published = 0) đạt được
 * mục đích tương tự mà không phá dữ liệu.
 */
export const DELETE = route(async (_request: Request, { params }: Params) => {
  await requireEditor();
  const sectionId = parseId((await params).sectionId, "sectionId");
  const section = await loadSection(sectionId);

  const progress = await queryOne<Row & { total: number }>(
    `SELECT COUNT(*) AS total
       FROM user_lesson_progress ulp
       JOIN lessons l ON l.id = ulp.lesson_id
       JOIN units   u ON u.id = l.unit_id
      WHERE u.section_id = ?`,
    [sectionId],
  );
  if (Number(progress?.total ?? 0) > 0) {
    throw ApiError.conflict(
      "Da co hoc vien hoc trong chang nay. Hay bo xuat ban thay vi xoa.",
    );
  }

  await transaction(async (conn) => {
    await conn.query(`DELETE FROM sections WHERE id = ?`, [sectionId]);
    await bumpCourseVersion(conn, section.course_id);
  });

  return ok({ deleted: true });
});
