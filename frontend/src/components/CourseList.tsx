import { useNavigate } from "react-router";
import { useState } from "react";
import { CheckIcon } from "@/components/Icons";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/client/api";
import { useSession } from "@/lib/session";

export interface CourseCard {
  id: number;
  title: string;
  description: string | null;
  flag: string | null;
  language: string;
  enrolled: boolean;
  lessonsCompleted: number;
  totalLessons: number;
  xpInCourse: number;
  isCurrent: boolean;
}

export function CourseList({ courses }: { courses: CourseCard[] }) {
  const navigate = useNavigate();
  const { refresh } = useSession();
  const [pendingId, setPendingId] = useState<number | null>(null);

  async function choose(id: number) {
    setPendingId(id);
    try {
      await api(`/api/courses/${id}/enroll`, {
        method: "POST",
        body: { setAsCurrent: true },
      });
      await refresh(); // khoa dang hoc vua doi
      navigate("/learn");
    } finally {
      setPendingId(null);
    }
  }

  if (courses.length === 0) {
    return (
      <p className="rounded-2xl border-2 border-line bg-surface p-6 text-center font-bold text-ink-muted">
        Chưa có khoá học nào được xuất bản.
      </p>
    );
  }

  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {courses.map((course) => {
        const percent =
          course.totalLessons === 0
            ? 0
            : Math.round((course.lessonsCompleted / course.totalLessons) * 100);

        return (
          <li
            key={course.id}
            className={[
              "flex flex-col rounded-2xl border-2 bg-surface p-5 transition-colors",
              course.isCurrent ? "border-primary" : "border-line",
            ].join(" ")}
          >
            <div className="flex items-start gap-3">
              <span className="text-4xl" aria-hidden>
                {course.flag ?? "🌐"}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h2 className="truncate text-lg font-extrabold text-ink">{course.title}</h2>
                  {course.isCurrent && (
                    <span className="flex shrink-0 items-center gap-1 rounded-lg bg-primary-soft px-2 py-0.5 text-[11px] font-extrabold uppercase text-primary-ink">
                      <CheckIcon width={12} height={12} />
                      Đang học
                    </span>
                  )}
                </div>
                <p className="text-xs font-bold uppercase tracking-wide text-ink-faint">
                  {course.language}
                </p>
                {course.description && (
                  <p className="mt-1 text-sm font-semibold text-ink-muted">
                    {course.description}
                  </p>
                )}
              </div>
            </div>

            {course.enrolled && (
              <div className="mt-4">
                <div className="mb-1 flex justify-between text-xs font-extrabold text-ink-muted">
                  <span>
                    {course.lessonsCompleted}/{course.totalLessons} bài
                  </span>
                  <span>{course.xpInCourse} XP</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-line">
                  <div
                    className="h-full rounded-full bg-primary transition-[width] duration-500"
                    style={{ width: `${percent}%` }}
                  />
                </div>
              </div>
            )}

            <div className="mt-5">
              <Button
                fullWidth
                variant={course.isCurrent ? "outline" : "primary"}
                disabled={pendingId === course.id || course.isCurrent}
                onClick={() => choose(course.id)}
              >
                {course.isCurrent
                  ? "Đang theo học"
                  : pendingId === course.id
                    ? "Đang mở…"
                    : course.enrolled
                      ? "Tiếp tục khoá này"
                      : "Bắt đầu khoá này"}
              </Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
