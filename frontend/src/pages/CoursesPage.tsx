import { CourseList, type CourseCard } from "@/components/CourseList";
import { PageError, PageLoader } from "@/components/PageState";
import { useApiData } from "@/lib/useApiData";
import { useTitle } from "@/lib/useTitle";

interface CoursesResponse {
  courses: Array<{
    id: number;
    title: string;
    description: string | null;
    flag: string | null;
    learningLanguage: string;
    enrolled: boolean;
    lessonsCompleted: number;
    totalLessons: number;
    xpInCourse: number;
    isCurrent: boolean;
  }>;
}

export function CoursesPage() {
  useTitle("Khoá học · Học Tiếng Anh");
  const { data, error } = useApiData<CoursesResponse>("/api/courses");

  if (error) return <PageError message={error.message} />;
  if (!data) return <PageLoader />;

  const courses: CourseCard[] = data.courses.map((c) => ({
    id: c.id,
    title: c.title,
    description: c.description,
    flag: c.flag,
    language: c.learningLanguage,
    enrolled: c.enrolled,
    lessonsCompleted: c.lessonsCompleted,
    totalLessons: c.totalLessons,
    xpInCourse: c.xpInCourse,
    isCurrent: c.isCurrent,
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
