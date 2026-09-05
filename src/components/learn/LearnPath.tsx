"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckIcon, LockIcon, StarIcon, TrophyIcon } from "@/components/Icons";
import { Button } from "@/components/ui/Button";
import type { LessonNode, SectionNode } from "@/types/api";

// Độ lệch ngang của từng node, lặp lại theo chu kỳ 8 -> tạo đường zigzag mềm.
const OFFSETS = [0, 44, 68, 44, 0, -44, -68, -44];

function NodeButton({
  lesson,
  index,
  onSelect,
}: {
  lesson: LessonNode;
  index: number;
  onSelect: (lesson: LessonNode) => void;
}) {
  const offset = OFFSETS[index % OFFSETS.length];
  const locked = lesson.status === "locked";
  const active = lesson.status === "active";
  const done = lesson.status === "completed";
  const isTest = lesson.lessonType === "unit_test";

  const label = locked
    ? `${lesson.title} — chưa mở khoá`
    : done
      ? `${lesson.title} — đã hoàn thành, làm lại`
      : `${lesson.title} — bắt đầu`;

  return (
    <li
      className="flex justify-center transition-transform duration-300"
      style={{ transform: `translateX(${offset}px)` }}
    >
      <div className="relative flex flex-col items-center">
        {/* Bong bóng "BẮT ĐẦU" chỉ hiện trên node đang mở */}
        {active && (
          <div className="ht-bounce absolute -top-11 z-10 whitespace-nowrap rounded-xl border-2 border-primary bg-surface px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-primary-ink shadow-sm">
            Bắt đầu
            <span className="absolute -bottom-[7px] left-1/2 size-3 -translate-x-1/2 rotate-45 border-r-2 border-b-2 border-primary bg-surface" />
          </div>
        )}

        <button
          type="button"
          onClick={() => !locked && onSelect(lesson)}
          disabled={locked}
          aria-label={label}
          className={[
            "grid size-[68px] place-items-center rounded-full border-b-[6px] transition-all duration-100",
            "active:translate-y-1 active:border-b-0 disabled:active:translate-y-0 disabled:active:border-b-[6px]",
            locked
              ? "cursor-not-allowed bg-locked border-locked-dark text-locked-ink"
              : isTest
                ? "bg-xp border-xp-ink text-white hover:brightness-105"
                : "bg-primary border-primary-dark text-white hover:brightness-105",
            active ? "ring-4 ring-primary/25" : "",
          ].join(" ")}
        >
          {locked ? (
            <LockIcon width={28} height={28} />
          ) : done ? (
            <CheckIcon width={32} height={32} />
          ) : isTest ? (
            <TrophyIcon width={32} height={32} />
          ) : (
            <StarIcon width={32} height={32} />
          )}
        </button>
      </div>
    </li>
  );
}

/**
 * Cây bài học cuộn dọc hình zigzag.
 *
 * Bấm một node sẽ mở popup xác nhận thay vì nhảy thẳng vào bài: người học biết
 * trước mình sắp làm gì và mất bao nhiêu XP, đồng thời tránh vào nhầm bài khi
 * lỡ chạm trên điện thoại.
 */
export function LearnPath({ sections }: { sections: SectionNode[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<LessonNode | null>(null);
  const [starting, setStarting] = useState(false);

  let nodeIndex = 0;

  return (
    <>
      <div className="flex flex-col gap-12">
        {sections.map((section) => (
          <section key={section.sectionId}>
            <h2 className="mb-6 text-center text-sm font-extrabold uppercase tracking-widest text-ink-faint">
              {section.title}
            </h2>

            {section.units.map((unit) => (
              <div key={unit.unitId} className="mb-10">
                {/* Banner unit — dùng màu do biên tập viên đặt trong bảng units */}
                <div
                  className="mb-8 flex items-center justify-between gap-4 rounded-2xl px-5 py-4 text-white shadow-sm"
                  style={{ backgroundColor: unit.colorHex }}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold uppercase tracking-widest opacity-80">
                      Phần {unit.position}
                    </p>
                    <h3 className="truncate text-lg font-extrabold">{unit.title}</h3>
                    {unit.description && (
                      <p className="truncate text-sm font-semibold opacity-90">
                        {unit.description}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 rounded-xl bg-black/20 px-3 py-1.5 text-sm font-extrabold tabular-nums">
                    {unit.lessonsCompleted}/{unit.lessonCount}
                  </div>
                </div>

                <ul className="flex flex-col items-center gap-5">
                  {unit.lessons.map((lesson) => (
                    <NodeButton
                      key={lesson.lessonId}
                      lesson={lesson}
                      index={nodeIndex++}
                      onSelect={setSelected}
                    />
                  ))}
                </ul>
              </div>
            ))}
          </section>
        ))}
      </div>

      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelected(null)}
        >
          <div
            className="ht-slide-up w-full max-w-sm rounded-3xl border-2 border-line bg-surface p-6 sm:ht-pop"
            onClick={(event) => event.stopPropagation()}
          >
            <p className="text-xs font-extrabold uppercase tracking-widest text-ink-faint">
              {selected.lessonType === "unit_test" ? "Bài kiểm tra" : "Bài học"}
            </p>
            <h3 className="mt-1 text-xl font-extrabold text-ink">{selected.title}</h3>

            <div className="mt-4 flex flex-wrap gap-2">
              <span className="rounded-lg bg-xp-soft px-2.5 py-1 text-sm font-extrabold text-xp-ink">
                +{selected.xpReward} XP
              </span>
              {selected.timesCompleted > 0 && (
                <span className="rounded-lg bg-primary-soft px-2.5 py-1 text-sm font-extrabold text-primary-ink">
                  Đúng {selected.bestAccuracy}% · đã làm {selected.timesCompleted} lần
                </span>
              )}
            </div>

            <div className="mt-6 flex flex-col gap-2">
              <Button
                size="lg"
                fullWidth
                disabled={starting}
                onClick={() => {
                  setStarting(true);
                  router.push(`/lesson/${selected.lessonId}`);
                }}
              >
                {starting
                  ? "Đang mở…"
                  : selected.status === "completed"
                    ? "Làm lại"
                    : "Bắt đầu"}
              </Button>
              <Button
                size="md"
                variant="ghost"
                fullWidth
                onClick={() => setSelected(null)}
                disabled={starting}
              >
                Để sau
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
