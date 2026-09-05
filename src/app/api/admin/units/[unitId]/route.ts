import { requireEditor } from "@/lib/auth";
import { queryOne, transaction, type Row } from "@/lib/db";
import { ApiError, ok, parseBody, parseId, route } from "@/lib/http";
import { updateUnitSchema } from "@/lib/adminValidation";
import { assertFound, buildUpdate, bumpCourseVersion } from "@/lib/adminContent";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ unitId: string }> };

interface UnitRow extends Row {
  id: number;
  course_id: number;
}

async function loadUnit(unitId: number): Promise<UnitRow> {
  return assertFound(
    await queryOne<UnitRow>(`SELECT id, course_id FROM units WHERE id = ?`, [unitId]),
    "phan hoc",
  );
}

export const PATCH = route(async (request: Request, { params }: Params) => {
  await requireEditor();
  const unitId = parseId((await params).unitId, "unitId");
  const input = await parseBody(request, updateUnitSchema);
  const unit = await loadUnit(unitId);

  const { setSql, params: values } = buildUpdate(input, {
    title: "title",
    description: "description",
    colorHex: "color_hex",
    isPublished: "is_published",
    position: "position",
  });

  await transaction(async (conn) => {
    await conn.query(`UPDATE units SET ${setSql} WHERE id = ?`, [...values, unitId]);
    await bumpCourseVersion(conn, unit.course_id);
  });

  return ok({ updated: true });
});

export const DELETE = route(async (_request: Request, { params }: Params) => {
  await requireEditor();
  const unitId = parseId((await params).unitId, "unitId");
  const unit = await loadUnit(unitId);

  const progress = await queryOne<Row & { total: number }>(
    `SELECT COUNT(*) AS total
       FROM user_lesson_progress ulp
       JOIN lessons l ON l.id = ulp.lesson_id
      WHERE l.unit_id = ?`,
    [unitId],
  );
  if (Number(progress?.total ?? 0) > 0) {
    throw ApiError.conflict("Da co hoc vien hoc phan nay. Hay bo xuat ban thay vi xoa.");
  }

  await transaction(async (conn) => {
    await conn.query(`DELETE FROM units WHERE id = ?`, [unitId]);
    await bumpCourseVersion(conn, unit.course_id);
  });

  return ok({ deleted: true });
});
