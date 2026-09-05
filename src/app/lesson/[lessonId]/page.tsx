import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { LessonRunner } from "@/components/lesson/LessonRunner";
import { getCurrentUser } from "@/lib/auth";
import { queryOne, type Row } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Bài học · Học Tiếng Anh" };

interface LessonRow extends Row {
  title: string | null;
  position: number;
  unit_title: string;
}

/**
 * Màn hình làm bài — nằm NGOÀI khung (app) nên chiếm trọn màn hình, không có
 * thanh điều hướng. Đây là chủ ý: khi đang học thì không nên có gì để bấm ra.
 */
export default async function LessonPage({
  params,
}: {
  params: Promise<{ lessonId: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { lessonId } = await params;
  const id = Number(lessonId);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const lesson = await queryOne<LessonRow>(
    `SELECT l.title, l.position, u.title AS unit_title
       FROM lessons l JOIN units u ON u.id = l.unit_id
      WHERE l.id = ? AND l.is_published = 1
      LIMIT 1`,
    [id],
  );
  if (!lesson) notFound();

  return (
    <LessonRunner
      startPath={`/api/lessons/${id}/start`}
      startBody={{}}
      title={`${lesson.unit_title} · ${lesson.title ?? `Bài ${lesson.position}`}`}
    />
  );
}
