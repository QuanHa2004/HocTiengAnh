"use client";

import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

/**
 * Các mảnh giao diện dùng chung cho khu quản trị.
 *
 * Khu học viên và khu quản trị cố ý KHÔNG dùng chung form: người học bấm nút to,
 * ít lựa chọn, mỗi màn một việc; người soạn bài thì nhập liệu dày đặc và cần
 * nhìn thấy nhiều thứ cùng lúc. Ép chung một bộ component sẽ làm hỏng cả hai.
 * Nhưng vẫn dùng chung HỆ MÀU (token trong globals.css) để không lạc quẻ.
 */

const FIELD_BASE =
  "w-full rounded-xl border-2 border-line bg-surface px-3 py-2 text-sm font-semibold text-ink " +
  "outline-none transition-colors placeholder:font-medium placeholder:text-ink-faint " +
  "focus:border-info disabled:bg-surface-alt disabled:text-ink-faint";

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-extrabold uppercase tracking-wide text-ink-muted">
        {label}
      </span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs font-medium text-ink-faint">{hint}</span>}
      {error && <span className="mt-1 block text-xs font-bold text-danger-ink">{error}</span>}
    </label>
  );
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${FIELD_BASE} ${props.className ?? ""}`} />;
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${FIELD_BASE} resize-y ${props.className ?? ""}`} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${FIELD_BASE} ${props.className ?? ""}`} />;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border-2 border-line bg-surface p-4 ${className}`}>{children}</div>
  );
}

/** Nhãn trạng thái: nháp / đã xuất bản / lưu trữ. */
export function StatusPill({ published, label }: { published: boolean; label?: string }) {
  return (
    <span
      className={[
        "rounded-full px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wide",
        published ? "bg-primary-soft text-primary-ink" : "bg-surface-alt text-ink-faint",
      ].join(" ")}
    >
      {label ?? (published ? "Đã xuất bản" : "Nháp")}
    </span>
  );
}

const TYPE_LABELS: Record<string, string> = {
  word_bank: "Xếp câu",
  matching_pairs: "Nối cặp",
  picture_selection: "Chọn hình",
  fill_blank: "Điền từ",
};

export function TypeBadge({ type }: { type: string }) {
  return (
    <span className="rounded-full bg-info-soft px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-info-ink">
      {TYPE_LABELS[type] ?? type}
    </span>
  );
}

export { TYPE_LABELS };

/** Hộp báo lỗi chung, hiện thông điệp server trả về. */
export function ErrorBox({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="rounded-xl border-2 border-danger bg-danger-soft px-3 py-2 text-sm font-bold text-danger-ink"
    >
      {message}
    </p>
  );
}

/**
 * Nút xoá hai bước: bấm lần đầu đổi thành "Chắc chắn?", bấm lần nữa mới chạy.
 * Dùng thay cho window.confirm() vì confirm() chặn luôn cả tiến trình render và
 * trông lạc lõng giữa giao diện.
 */
export function DangerButton({
  onConfirm,
  children,
  armedLabel = "Chắc chắn?",
  armed,
  onArm,
  disabled,
}: {
  onConfirm: () => void;
  children: ReactNode;
  armedLabel?: string;
  armed: boolean;
  onArm: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => (armed ? onConfirm() : onArm())}
      className={[
        "rounded-lg px-2.5 py-1 text-xs font-extrabold uppercase tracking-wide transition-colors",
        armed
          ? "bg-danger text-white"
          : "text-ink-faint hover:bg-danger-soft hover:text-danger-ink",
        disabled ? "cursor-not-allowed opacity-40" : "",
      ].join(" ")}
    >
      {armed ? armedLabel : children}
    </button>
  );
}
