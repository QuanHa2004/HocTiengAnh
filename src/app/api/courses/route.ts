import { getCurrentUser } from "@/lib/auth";
import { query, type Row } from "@/lib/db";
import { ok, route } from "@/lib/http";

export const dynamic = "force-dynamic";

interface CourseRow extends Row {
  id: number;
  slug: string;
  title: string;
  description: string | null;
  content_version: number;
  from_flag: string | null;
  learn_flag: string | null;
  learn_language: string;
  enrolled: number;
  xp_in_course: number | null;
  lessons_completed: number | null;
}

/**
 * GET /api/courses — danh sách khoá học đã xuất bản.
 * Nếu đã đăng nhập thì kèm luôn tình trạng ghi danh, để màn chọn khoá học không
 * phải gọi thêm request thứ hai.
 */
export const GET = route(async () => {
  const user = await getCurrentUser();
  const userId = user?.id ?? 0;

  const courses = await query<CourseRow>(
    `SELECT c.id, c.slug, c.title, c.description, c.content_version,
            lf.flag_emoji AS from_flag,
            ll.flag_emoji AS learn_flag,
            ll.native_name AS learn_language,
            IF(uc.user_id IS NULL, 0, 1) AS enrolled,
            uc.xp_in_course, uc.lessons_completed
       FROM courses c
       JOIN languages lf ON lf.id = c.from_language_id
       JOIN languages ll ON ll.id = c.learning_language_id
       LEFT JOIN user_courses uc ON uc.course_id = c.id AND uc.user_id = ?
      WHERE c.status = 'published'
      ORDER BY c.position, c.id`,
    [userId],
  );

  return ok({
    courses: courses.map((c) => ({
      id: c.id,
      slug: c.slug,
      title: c.title,
      description: c.description,
      contentVersion: c.content_version,
      flag: c.learn_flag,
      fromFlag: c.from_flag,
      learningLanguage: c.learn_language,
      enrolled: c.enrolled === 1,
      xpInCourse: c.xp_in_course ?? 0,
      lessonsCompleted: c.lessons_completed ?? 0,
    })),
  });
});
