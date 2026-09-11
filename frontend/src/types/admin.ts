/** Hình dạng dữ liệu của GET /api/admin/courses/:id — cây nội dung một khoá học. */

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

export interface CourseTreeData {
  course: AdminCourse;
  sections: AdminSection[];
}
