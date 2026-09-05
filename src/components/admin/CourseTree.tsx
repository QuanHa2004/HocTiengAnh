"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card, DangerButton, ErrorBox, Select, StatusPill, TextInput } from "@/components/admin/ui";
import { api, ApiClientError } from "@/lib/client/api";
import type { AdminCourse, AdminSection } from "@/lib/adminTree";

interface TreeData {
  course: AdminCourse;
  sections: AdminSection[];
}

/**
 * Cây nội dung: chặng → phần → bài. Sửa tại chỗ, không có màn hình riêng cho
 * từng cấp.
 *
 * Sau MỖI thao tác ghi, component nạp lại toàn bộ cây từ server thay vì tự cập
 * nhật state cục bộ. Nghe có vẻ lãng phí, nhưng server còn tính lại nhiều thứ
 * mà client không thấy được: `position` của node mới, `units.lesson_count`,
 * `content_version`. Đoán những giá trị đó ở client là con đường ngắn nhất tới
 * một giao diện hiển thị sai lệch so với database.
 */
export function CourseTree({ initial }: { initial: TreeData }) {
  const [data, setData] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Node đang chờ xác nhận xoá, dạng "section:12". Chỉ một node tại một thời điểm. */
  const [armed, setArmed] = useState<string | null>(null);

  const { course, sections } = data;

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      setData(await api<TreeData>(`/api/admin/courses/${course.id}`));
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "Thao tác thất bại, thử lại.");
    } finally {
      setBusy(false);
      setArmed(null);
    }
  }

  const patch = (path: string, body: unknown) => run(() => api(path, { method: "PATCH", body }));
  const post = (path: string, body: unknown) => run(() => api(path, { method: "POST", body }));
  const remove = (path: string) => run(() => api(path, { method: "DELETE" }));

  const totalLessons = sections.reduce(
    (sum, s) => sum + s.units.reduce((n, u) => n + u.lessons.length, 0),
    0,
  );

  return (
    <div className="space-y-4">
      {/* ---------- Đầu trang: tên khoá + trạng thái xuất bản ---------- */}
      <Card>
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <EditableText
              value={course.title}
              onSave={(title) => patch(`/api/admin/courses/${course.id}`, { title })}
              className="text-2xl font-extrabold text-ink"
              disabled={busy}
            />
            <p className="mt-1 text-sm font-bold text-ink-muted">
              {sections.length} chặng · {totalLessons} bài học
            </p>
          </div>

          <Select
            value={course.status}
            disabled={busy}
            onChange={(e) => patch(`/api/admin/courses/${course.id}`, { status: e.target.value })}
            className="w-auto"
          >
            <option value="draft">Nháp</option>
            <option value="published">Đã xuất bản</option>
            <option value="archived">Lưu trữ</option>
          </Select>
        </div>

        {course.status !== "published" && (
          <p className="mt-3 rounded-xl bg-surface-alt px-3 py-2 text-xs font-bold text-ink-muted">
            Khoá học chưa xuất bản — học viên không nhìn thấy nó ở trang Khoá học.
          </p>
        )}
      </Card>

      <ErrorBox message={error} />

      {/* ---------- Cây ---------- */}
      {sections.map((section) => (
        <Card key={section.id} className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="h-4 w-4 shrink-0 rounded-full"
              style={{ backgroundColor: section.colorHex }}
              aria-hidden
            />
            <span className="text-xs font-extrabold uppercase tracking-wide text-ink-faint">
              Chặng {section.position}
            </span>
            <EditableText
              value={section.title}
              onSave={(title) => patch(`/api/admin/sections/${section.id}`, { title })}
              className="text-lg font-extrabold text-ink"
              disabled={busy}
            />
            <StatusPill published={section.isPublished} />

            <div className="ml-auto flex items-center gap-1">
              <PublishToggle
                published={section.isPublished}
                disabled={busy}
                onToggle={(isPublished) =>
                  patch(`/api/admin/sections/${section.id}`, { isPublished })
                }
              />
              <DangerButton
                armed={armed === `section:${section.id}`}
                onArm={() => setArmed(`section:${section.id}`)}
                onConfirm={() => remove(`/api/admin/sections/${section.id}`)}
                disabled={busy}
              >
                Xoá
              </DangerButton>
            </div>
          </div>

          {/* ----- Phần học ----- */}
          <div className="space-y-3 border-l-2 border-line pl-4">
            {section.units.map((unit) => (
              <div key={unit.id} className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wide text-ink-faint">
                    Phần {unit.position}
                  </span>
                  <EditableText
                    value={unit.title}
                    onSave={(title) => patch(`/api/admin/units/${unit.id}`, { title })}
                    className="font-extrabold text-ink"
                    disabled={busy}
                  />
                  <StatusPill published={unit.isPublished} />

                  <div className="ml-auto flex items-center gap-1">
                    <PublishToggle
                      published={unit.isPublished}
                      disabled={busy}
                      onToggle={(isPublished) =>
                        patch(`/api/admin/units/${unit.id}`, { isPublished })
                      }
                    />
                    <DangerButton
                      armed={armed === `unit:${unit.id}`}
                      onArm={() => setArmed(`unit:${unit.id}`)}
                      onConfirm={() => remove(`/api/admin/units/${unit.id}`)}
                      disabled={busy}
                    >
                      Xoá
                    </DangerButton>
                  </div>
                </div>

                {/* ----- Bài học ----- */}
                <ul className="space-y-1.5 border-l-2 border-line pl-4">
                  {unit.lessons.map((lesson) => (
                    <li
                      key={lesson.id}
                      className="flex flex-wrap items-center gap-2 rounded-xl bg-surface-alt px-3 py-2"
                    >
                      <Link
                        href={`/admin/lessons/${lesson.id}`}
                        className="font-bold text-info hover:underline"
                      >
                        {lesson.title ?? `Bài ${lesson.position}`}
                      </Link>

                      {lesson.lessonType === "unit_test" && (
                        <span className="rounded-full bg-xp-soft px-2 py-0.5 text-[11px] font-extrabold uppercase text-xp-ink">
                          Kiểm tra
                        </span>
                      )}

                      {/* Bài không có câu hỏi nào sẽ trả lỗi ngay khi học viên
                          bấm vào — đánh dấu đỏ để người soạn thấy trước. */}
                      <span
                        className={[
                          "text-xs font-bold",
                          lesson.exerciseCount === 0 ? "text-danger-ink" : "text-ink-muted",
                        ].join(" ")}
                      >
                        {lesson.exerciseCount === 0
                          ? "chưa có câu hỏi"
                          : `${lesson.exerciseCount} câu`}
                      </span>

                      <StatusPill published={lesson.isPublished} />

                      <div className="ml-auto flex items-center gap-1">
                        <PublishToggle
                          published={lesson.isPublished}
                          disabled={busy || lesson.exerciseCount === 0}
                          onToggle={(isPublished) =>
                            patch(`/api/admin/lessons/${lesson.id}`, { isPublished })
                          }
                        />
                        <DangerButton
                          armed={armed === `lesson:${lesson.id}`}
                          onArm={() => setArmed(`lesson:${lesson.id}`)}
                          onConfirm={() => remove(`/api/admin/lessons/${lesson.id}`)}
                          disabled={busy}
                        >
                          Xoá
                        </DangerButton>
                      </div>
                    </li>
                  ))}

                  <li>
                    <InlineAdd
                      label="+ Thêm bài học"
                      placeholder="Tên bài (để trống thì tự đánh số)"
                      required={false}
                      disabled={busy}
                      onSubmit={(title) =>
                        post("/api/admin/lessons", {
                          unitId: unit.id,
                          title: title || undefined,
                        })
                      }
                    />
                  </li>
                </ul>
              </div>
            ))}

            <InlineAdd
              label="+ Thêm phần"
              placeholder="Tên phần, ví dụ: Gia đình"
              disabled={busy}
              onSubmit={(title) => post("/api/admin/units", { sectionId: section.id, title })}
            />
          </div>
        </Card>
      ))}

      <InlineAdd
        label="+ Thêm chặng"
        placeholder="Tên chặng, ví dụ: Chặng 3 — Giao tiếp"
        disabled={busy}
        onSubmit={(title) => post("/api/admin/sections", { courseId: course.id, title })}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */

/**
 * Chữ bấm vào là sửa được ngay tại chỗ.
 *
 * Đổi giữa chế độ xem và chế độ sửa bằng `key` chứ không bằng effect: khi thoát
 * chế độ sửa, input bị gỡ hẳn nên không cần đặt lại giá trị nháp cho nó — tránh
 * kiểu setState-trong-effect mà React Compiler cảnh báo.
 */
function EditableText({
  value,
  onSave,
  className = "",
  disabled,
}: {
  value: string;
  onSave: (next: string) => void;
  className?: string;
  disabled?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  if (!editing) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          setDraft(value);
          setEditing(true);
        }}
        title="Bấm để đổi tên"
        className={`truncate text-left hover:underline disabled:no-underline ${className}`}
      >
        {value}
      </button>
    );
  }

  const commit = () => {
    const next = draft.trim();
    setEditing(false);
    if (next && next !== value) onSave(next);
  };

  return (
    <TextInput
      value={draft}
      autoFocus
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit();
        if (e.key === "Escape") setEditing(false);
      }}
      className="max-w-xs"
    />
  );
}

function PublishToggle({
  published,
  onToggle,
  disabled,
}: {
  published: boolean;
  onToggle: (next: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onToggle(!published)}
      className="rounded-lg px-2.5 py-1 text-xs font-extrabold uppercase tracking-wide text-ink-faint transition-colors hover:bg-primary-soft hover:text-primary-ink disabled:cursor-not-allowed disabled:opacity-40"
      title={
        disabled && !published ? "Thêm câu hỏi trước khi xuất bản" : undefined
      }
    >
      {published ? "Ẩn" : "Xuất bản"}
    </button>
  );
}

/** Nút "+ Thêm ..." mở ra một ô nhập ngay tại chỗ. */
function InlineAdd({
  label,
  placeholder,
  onSubmit,
  disabled,
  required = true,
}: {
  label: string;
  placeholder: string;
  onSubmit: (value: string) => void;
  disabled?: boolean;
  required?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");

  if (!open) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          setValue("");
          setOpen(true);
        }}
        className="rounded-xl px-2 py-1 text-sm font-extrabold text-ink-faint transition-colors hover:bg-surface-alt hover:text-info disabled:opacity-40"
      >
        {label}
      </button>
    );
  }

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (required && !value.trim()) return;
    setOpen(false);
    onSubmit(value.trim());
  };

  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
      <TextInput
        value={value}
        autoFocus
        placeholder={placeholder}
        maxLength={120}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        className="max-w-xs"
      />
      <Button type="submit" size="sm" disabled={disabled}>
        Thêm
      </Button>
      <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
        Huỷ
      </Button>
    </form>
  );
}
