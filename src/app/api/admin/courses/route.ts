import type { ResultSetHeader } from "mysql2";
import { requireEditor } from "@/lib/auth";
import { query, transaction, type Row } from "@/lib/db";
import { ApiError, ok, parseBody, route } from "@/lib/http";
import { createCourseSchema } from "@/lib/adminValidation";

export const dynamic = "force-dynamic";

interface AdminCourseRow extends Row {
  id: number;
  slug: string;
  title: string;
  description: string | null;
  status: "draft" | "published" | "archived";
  position: number;
  section_count: number;
  lesson_count: number;
  exercise_count: number;
}

interface LanguageRow extends Row {
  id: number;
  code: string;
  native_name: string;
  flag_emoji: string | null;
}

/**
 * GET /api/admin/courses — danh sách khoá học kèm số liệu tổng hợp.
 *
 * Khác /api/courses ở hai điểm: trả về CẢ khoá nháp và khoá lưu trữ, và không
 * quan tâm người dùng đã ghi danh hay chưa. Kèm luôn danh sách ngôn ngữ để form
 * tạo khoá học không phải gọi thêm một request nữa.
 */
export const GET = route(async () => {
  await requireEditor();

  const courses = await query<AdminCourseRow>(
    `SELECT c.id, c.slug, c.title, c.description, c.status, c.position,
            (SELECT COUNT(*) FROM sections  s WHERE s.course_id = c.id) AS section_count,
            (SELECT COUNT(*) FROM lessons   l WHERE l.course_id = c.id) AS lesson_count,
            (SELECT COUNT(*) FROM exercises e WHERE e.course_id = c.id) AS exercise_count
       FROM courses c
      ORDER BY c.position, c.id`,
  );

  const languages = await query<LanguageRow>(
    `SELECT id, code, native_name, flag_emoji
       FROM languages WHERE is_active = 1 ORDER BY id`,
  );

  return ok({
    courses: courses.map((c) => ({
      id: c.id,
      slug: c.slug,
      title: c.title,
      description: c.description,
      status: c.status,
      position: c.position,
      sectionCount: Number(c.section_count),
      lessonCount: Number(c.lesson_count),
      exerciseCount: Number(c.exercise_count),
    })),
    languages: languages.map((l) => ({
      id: l.id,
      code: l.code,
      name: l.native_name,
      flag: l.flag_emoji,
    })),
  });
});

/** POST /api/admin/courses — tạo khoá học mới, mặc định ở trạng thái nháp. */
export const POST = route(async (request: Request) => {
  await requireEditor();
  const input = await parseBody(request, createCourseSchema);

  const clash = await query<Row & { id: number }>(
    `SELECT id FROM courses WHERE slug = ? LIMIT 1`,
    [input.slug],
  );
  if (clash.length > 0) throw ApiError.conflict("Slug nay da duoc dung");

  const id = await transaction(async (conn) => {
    const [result] = await conn.query<ResultSetHeader>(
      `INSERT INTO courses
         (slug, from_language_id, learning_language_id, title, description, status, position)
       SELECT ?, ?, ?, ?, ?, ?, COALESCE(MAX(position), 0) + 1 FROM courses`,
      [
        input.slug,
        input.fromLanguageId,
        input.learningLanguageId,
        input.title,
        input.description ?? null,
        input.status ?? "draft",
      ],
    );
    return result.insertId;
  });

  return ok({ id }, 201);
});
