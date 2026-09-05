import { query, queryOne, type Row } from "@/lib/db";
import { assertFound } from "@/lib/adminContent";

/**
 * Đọc toàn bộ cây nội dung của một khoá học.
 *
 * Dùng chung cho cả route handler (/api/admin/courses/:id) lẫn Server Component
 * (/admin/courses/:id). Trang quản trị gọi thẳng hàm này để bớt một chặng HTTP,
 * còn API vẫn cần thiết vì phía client phải nạp lại cây sau mỗi lần sửa.
 */

export interface AdminLesson {
  id: number;
  title: string | null;
  position: number;
  isPublished: boolean;
  lessonType: string;
  exerciseCount: number;
}

export interface AdminUnit {
  id: number;
  title: string;
  position: number;
  isPublished: boolean;
  colorHex: string;
  lessons: AdminLesson[];
}

export interface AdminSection {
  id: number;
  title: string;
  subtitle: string | null;
  position: number;
  isPublished: boolean;
  colorHex: string;
  units: AdminUnit[];
}

export interface AdminCourse {
  id: number;
  slug: string;
  title: string;
  description: string | null;
  status: string;
  contentVersion: number;
}

interface CourseRow extends Row {
  id: number;
  slug: string;
  title: string;
  description: string | null;
  status: string;
  content_version: number;
}

interface TreeRow extends Row {
  section_id: number;
  section_title: string;
  section_subtitle: string | null;
  section_position: number;
  section_published: 0 | 1;
  section_color: string;
  unit_id: number | null;
  unit_title: string | null;
  unit_position: number | null;
  unit_published: 0 | 1 | null;
  unit_color: string | null;
  lesson_id: number | null;
  lesson_title: string | null;
  lesson_position: number | null;
  lesson_published: 0 | 1 | null;
  lesson_type: string | null;
  attached: number | null;
}

export async function loadCourseTree(
  courseId: number,
): Promise<{ course: AdminCourse; sections: AdminSection[] }> {
  const row = assertFound(
    await queryOne<CourseRow>(
      `SELECT id, slug, title, description, status, content_version
         FROM courses WHERE id = ?`,
      [courseId],
    ),
    "khoa hoc",
  );

  /*
   * MỘT truy vấn LEFT JOIN rồi gom nhóm trong JS, thay vì N+1 truy vấn theo
   * từng chặng và từng phần. Khoá cỡ vài trăm bài vẫn gọn trong một lần đi-về.
   *
   * LEFT JOIN chứ không INNER JOIN là có chủ ý: chặng vừa tạo, chưa có phần nào
   * bên trong, vẫn phải hiện ra — nếu không người soạn sẽ tưởng thao tác tạo
   * vừa rồi bị lỗi và bấm thêm lần nữa.
   */
  const rows = await query<TreeRow>(
    `SELECT s.id AS section_id, s.title AS section_title, s.subtitle AS section_subtitle,
            s.position AS section_position, s.is_published AS section_published,
            s.color_hex AS section_color,
            u.id AS unit_id, u.title AS unit_title, u.position AS unit_position,
            u.is_published AS unit_published, u.color_hex AS unit_color,
            l.id AS lesson_id, l.title AS lesson_title, l.position AS lesson_position,
            l.is_published AS lesson_published, l.lesson_type,
            (SELECT COUNT(*) FROM lesson_exercises le WHERE le.lesson_id = l.id) AS attached
       FROM sections s
       LEFT JOIN units   u ON u.section_id = s.id
       LEFT JOIN lessons l ON l.unit_id = u.id
      WHERE s.course_id = ?
      ORDER BY s.position, u.position, l.position`,
    [courseId],
  );

  const sections: AdminSection[] = [];

  for (const r of rows) {
    let section = sections.find((s) => s.id === r.section_id);
    if (!section) {
      section = {
        id: r.section_id,
        title: r.section_title,
        subtitle: r.section_subtitle,
        position: r.section_position,
        isPublished: r.section_published === 1,
        colorHex: r.section_color,
        units: [],
      };
      sections.push(section);
    }
    if (r.unit_id == null) continue;

    let unit = section.units.find((u) => u.id === r.unit_id);
    if (!unit) {
      unit = {
        id: r.unit_id,
        title: r.unit_title ?? "",
        position: r.unit_position ?? 0,
        isPublished: r.unit_published === 1,
        colorHex: r.unit_color ?? "#58CC02",
        lessons: [],
      };
      section.units.push(unit);
    }
    if (r.lesson_id == null) continue;

    unit.lessons.push({
      id: r.lesson_id,
      title: r.lesson_title,
      position: r.lesson_position ?? 0,
      isPublished: r.lesson_published === 1,
      lessonType: r.lesson_type ?? "lesson",
      exerciseCount: Number(r.attached ?? 0),
    });
  }

  return {
    course: {
      id: row.id,
      slug: row.slug,
      title: row.title,
      description: row.description,
      status: row.status,
      contentVersion: row.content_version,
    },
    sections,
  };
}
