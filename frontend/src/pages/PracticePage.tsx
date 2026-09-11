import { LessonRunner } from "@/components/lesson/LessonRunner";
import { useTitle } from "@/lib/useTitle";

const START_BODY = { exerciseCount: 5 };

/**
 * Bài luyện tập hồi tim. Dùng lại nguyên bộ điều phối của bài học, chỉ đổi
 * endpoint khởi tạo — server tự lo phần "sai không trừ tim, xong thì +1 tim".
 */
export function PracticePage() {
  useTitle("Luyện tập · Học Tiếng Anh");
  return <LessonRunner startPath="/api/practice/start" startBody={START_BODY} title="Luyện tập · Ôn lại bài cũ" />;
}
