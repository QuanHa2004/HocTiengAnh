import { requireEditor } from "@/lib/auth";
import { execute, queryOne, type Row } from "@/lib/db";
import { ApiError, ok, parseBody, parseId, route } from "@/lib/http";
import { updateCourseSchema } from "@/lib/adminValidation";
import { buildUpdate } from "@/lib/adminContent";
import { loadCourseTree } from "@/lib/adminTree";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ courseId: string }> };

/**
 * GET /api/admin/courses/:id — toàn bộ cây nội dung của một khoá học.
 * Giao diện gọi lại endpoint này sau mỗi lần thêm/sửa/xoá để vẽ lại cây.
 */
export const GET = route(async (_request: Request, { params }: Params) => {
  await requireEditor();
  const courseId = parseId((await params).courseId, "courseId");
  return ok(await loadCourseTree(courseId));
});

export const PATCH = route(async (request: Request, { params }: Params) => {
  await requireEditor();
  const courseId = parseId((await params).courseId, "courseId");
  const input = await parseBody(request, updateCourseSchema);

  const { setSql, params: values } = buildUpdate(input, {
    title: "title",
    description: "description",
    status: "status",
    position: "position",
  });

  const result = await execute(
    `UPDATE courses SET ${setSql}, content_version = content_version + 1 WHERE id = ?`,
    [...values, courseId],
  );
  if (result.affectedRows === 0) throw ApiError.notFound("Khong tim thay khoa hoc");

  return ok({ updated: true });
});

/**
 * DELETE /api/admin/courses/:id — chỉ cho xoá khi CHƯA có ai ghi danh.
 *
 * Khoá ngoại của user_courses / user_lesson_progress đang để ON DELETE CASCADE,
 * nên xoá khoá học sẽ cuốn theo toàn bộ tiến độ của học viên. Thà chặn lại và
 * bảo người soạn chuyển sang trạng thái "archived" — khoá biến mất khỏi danh
 * sách nhưng dữ liệu học tập vẫn còn nguyên.
 */
export const DELETE = route(async (_request: Request, { params }: Params) => {
  await requireEditor();
  const courseId = parseId((await params).courseId, "courseId");

  const learners = await queryOne<Row & { total: number }>(
    `SELECT COUNT(*) AS total FROM user_courses WHERE course_id = ?`,
    [courseId],
  );
  if (Number(learners?.total ?? 0) > 0) {
    throw ApiError.conflict(
      "Da co hoc vien ghi danh khoa nay. Hay chuyen sang trang thai 'archived' thay vi xoa.",
    );
  }

  const result = await execute(`DELETE FROM courses WHERE id = ?`, [courseId]);
  if (result.affectedRows === 0) throw ApiError.notFound("Khong tim thay khoa hoc");

  return ok({ deleted: true });
});
