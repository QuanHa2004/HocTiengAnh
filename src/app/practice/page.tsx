import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LessonRunner } from "@/components/lesson/LessonRunner";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Luyện tập · Học Tiếng Anh" };

/**
 * Bài luyện tập hồi tim. Dùng lại nguyên bộ điều phối của bài học, chỉ đổi
 * endpoint khởi tạo — server tự lo phần "sai không trừ tim, xong thì +1 tim".
 */
export default async function PracticePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <LessonRunner
      startPath="/api/practice/start"
      startBody={{ exerciseCount: 5 }}
      title="Luyện tập · Ôn lại bài cũ"
    />
  );
}
