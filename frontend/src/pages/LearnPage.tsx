import { Link } from "react-router";
import { Mascot } from "@/components/Mascot";
import { PageError, PageLoader } from "@/components/PageState";
import { GoalStrip } from "@/components/learn/GoalStrip";
import { LearnPath } from "@/components/learn/LearnPath";
import { Button } from "@/components/ui/Button";
import { useCurrentUser } from "@/lib/session";
import { useShell } from "@/lib/shell";
import { useApiData } from "@/lib/useApiData";
import { useTitle } from "@/lib/useTitle";
import type { SectionNode } from "@/types/api";

interface PathResponse {
  course: { id: number; title: string; flag: string | null; contentVersion: number };
  currentLessonId: number | null;
  sections: SectionNode[];
}

/** Màn hình chính /learn: mục tiêu ngày + cây bài học zigzag. */
export function LearnPage() {
  useTitle("Học · Học Tiếng Anh");
  const user = useCurrentUser();
  const { stats } = useShell();
  const courseId = user.currentCourseId;
  const path = useApiData<PathResponse>(courseId ? `/api/courses/${courseId}/path` : null);

  if (!courseId) {
    return <EmptyState title="Chọn khoá học để bắt đầu" cta="Xem khoá học" to="/courses" />;
  }
  if (path.error) {
    return path.error.status === 404
      ? <EmptyState title="Khoá học này không còn mở" cta="Chọn khoá khác" to="/courses" />
      : <PageError message={path.error.message} />;
  }
  if (!path.data || !stats) return <PageLoader />;

  if (path.data.sections.length === 0) {
    return <EmptyState title="Khoá học này chưa có bài nào được xuất bản" cta="Chọn khoá khác" to="/courses" />;
  }

  return (
    <>
      <GoalStrip stats={stats} />
      <LearnPath sections={path.data.sections} />
    </>
  );
}

function EmptyState({ title, cta, to }: { title: string; cta: string; to: string }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-3xl border-2 border-line bg-surface px-6 py-14 text-center">
      <Mascot mood="think" size={104} />
      <h2 className="text-xl font-extrabold text-ink">{title}</h2>
      <Link to={to}>
        <Button size="lg">{cta}</Button>
      </Link>
    </div>
  );
}
