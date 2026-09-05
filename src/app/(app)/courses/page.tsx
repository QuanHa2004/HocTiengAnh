import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CourseList, type CourseCard } from "@/components/CourseList";
import { getCurrentUser } from "@/lib/auth";
import { query, type Row } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Khoá học · Học Tiếng Anh" };

interface CourseRow extends Row {
  id: number;
  title: string;
  description: string | null;
  flag: string | null;
  language: string;
  enrolled: number;
  lessons_completed: number | null;
  xp_in_course: number | null;
  total_lessons: number;
}

export default async function CoursesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const rows = await query<CourseRow>(
    `SELECT c.id, c.title, c.description,
            ll.flag_emoji  AS flag,
            ll.native_name AS language,
            IF(uc.user_id IS NULL, 0, 1) AS enrolled,
            uc.lessons_completed, uc.xp_in_course,
            (SELECT COUNT(*) FROM lessons l
              WHERE l.course_id = c.id AND l.is_published = 1) AS total_lessons
       FROM courses c
       JOIN languages ll ON ll.id = c.learning_language_id
       LEFT JOIN user_courses uc ON uc.course_id = c.id AND uc.user_id = ?
      WHERE c.status = 'published'
      ORDER BY c.position, c.id`,
    [user.id],
  );

  const courses: CourseCard[] = rows.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    flag: r.flag,
    language: r.language,
    enrolled: r.enrolled === 1,
    lessonsCompleted: r.lessons_completed ?? 0,
    totalLessons: r.total_lessons,
    xpInCourse: r.xp_in_course ?? 0,
    isCurrent: r.id === user.current_course_id,
  }));

  return (
    <div>
      <h1 className="mb-1 text-2xl font-extrabold text-ink">Khoá học</h1>
      <p className="mb-6 text-sm font-bold text-ink-muted">
        Chọn khoá học bạn muốn theo. Tiến độ của từng khoá được lưu riêng.
      </p>
      <CourseList courses={courses} />
    </div>
  );
}
