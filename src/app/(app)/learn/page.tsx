import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Mascot } from "@/components/Mascot";
import { GoalStrip } from "@/components/learn/GoalStrip";
import { LearnPath } from "@/components/learn/LearnPath";
import { Button } from "@/components/ui/Button";
import { getCurrentUser } from "@/lib/auth";
import { buildLearningPath } from "@/lib/learning";
import { getHeaderStats } from "@/lib/stats";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Học · Học Tiếng Anh" };

/**
 * Màn hình chính /learn.
 *
 * Server Component: gọi thẳng buildLearningPath() và getHeaderStats() thay vì
 * fetch qua /api — không có chặng HTTP thừa, và HTML trả về đã có sẵn nội dung
 * nên không thấy khoảng trống loading.
 */
export default async function LearnPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const stats = await getHeaderStats(user);

  if (!user.current_course_id) {
    return <EmptyState title="Chọn khoá học để bắt đầu" cta="Xem khoá học" href="/courses" />;
  }

  const sections = await buildLearningPath(user.id, user.current_course_id);

  if (sections.length === 0) {
    return (
      <EmptyState
        title="Khoá học này chưa có bài nào được xuất bản"
        cta="Chọn khoá khác"
        href="/courses"
      />
    );
  }

  return (
    <>
      <GoalStrip stats={stats} />
      <LearnPath sections={sections} />
    </>
  );
}

function EmptyState({ title, cta, href }: { title: string; cta: string; href: string }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-3xl border-2 border-line bg-surface px-6 py-14 text-center">
      <Mascot mood="think" size={104} />
      <h2 className="text-xl font-extrabold text-ink">{title}</h2>
      <Link href={href}>
        <Button size="lg">{cta}</Button>
      </Link>
    </div>
  );
}
