"use client";

import { useRef, useState } from "react";
import { ErrorBox } from "@/components/admin/ui";
import { ApiClientError } from "@/lib/client/api";

export interface MediaOption {
  id: number;
  url: string;
  altText: string | null;
  width: number | null;
  height: number | null;
  isUpload: boolean;
}

/**
 * Chọn ảnh cho câu "chọn hình", kèm tải ảnh mới lên.
 *
 * Danh sách ảnh do component CHA giữ, không phải mỗi picker giữ một bản: một
 * câu hỏi có tới 4 ô ảnh, mà ảnh vừa tải lên ở ô này thường được dùng lại ngay
 * cho ô khác. Mỗi picker giữ danh sách riêng thì ảnh mới chỉ hiện ở đúng một ô.
 */
export function MediaPicker({
  media,
  value,
  onChange,
  onUploaded,
  defaultAltText,
  disabled,
}: {
  media: MediaOption[];
  value: number;
  onChange: (assetId: number) => void;
  onUploaded: (asset: MediaOption) => void;
  defaultAltText?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const selected = media.find((m) => m.id === value);

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(true)}
        title={selected ? (selected.altText ?? "Đổi ảnh") : "Chọn ảnh"}
        className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-line bg-surface-alt transition-colors hover:border-info disabled:opacity-40"
      >
        {selected ? (
          // eslint-disable-next-line @next/next/no-img-element -- ảnh tĩnh trong public/, kích thước nhỏ cố định
          <img src={selected.url} alt="" className="h-full w-full object-contain" />
        ) : (
          <span className="text-lg text-ink-faint" aria-hidden>
            +
          </span>
        )}
      </button>

      {open && (
        <MediaDialog
          media={media}
          value={value}
          defaultAltText={defaultAltText}
          onUploaded={onUploaded}
          onPick={(id) => {
            onChange(id);
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

/* -------------------------------------------------------------------------- */

function MediaDialog({
  media,
  value,
  defaultAltText,
  onPick,
  onUploaded,
  onClose,
}: {
  media: MediaOption[];
  value: number;
  defaultAltText?: string;
  onPick: (assetId: number) => void;
  onUploaded: (asset: MediaOption) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const term = search.trim().toLowerCase();
  const visible = term
    ? media.filter(
        (m) =>
          (m.altText ?? "").toLowerCase().includes(term) || m.url.toLowerCase().includes(term),
      )
    : media;

  async function upload(file: File) {
    setUploading(true);
    setError(null);
    setNotice(null);

    const form = new FormData();
    form.append("file", file);
    // Chú thích ảnh mặc định lấy theo nhãn của lựa chọn đang soạn; không có thì
    // dùng tên file. Bỏ trống hẳn sẽ để lại một ảnh không có mô tả cho a11y.
    form.append("altText", defaultAltText?.trim() || file.name.replace(/\.[^.]+$/, ""));

    try {
      // Dùng fetch trực tiếp chứ không qua api(): helper đó đặt cứng
      // content-type là application/json, còn multipart cần trình duyệt tự
      // sinh header kèm boundary.
      const res = await fetch("/api/admin/media", { method: "POST", body: form });
      const data = await res.json();

      if (!res.ok) {
        const failure = data.error as { code: string; message: string } | undefined;
        throw new ApiClientError(
          res.status,
          failure?.code ?? "INTERNAL_ERROR",
          failure?.message ?? "Tải lên thất bại",
        );
      }

      if (data.deduplicated) {
        setNotice("Ảnh này đã có sẵn — dùng lại ảnh cũ, không tạo bản sao.");
      }
      onUploaded(data.asset);
      onPick(data.asset.id);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "Tải lên thất bại, thử lại.");
      setUploading(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chọn ảnh"
      tabIndex={-1}
      autoFocus
      onKeyDown={(e) => e.key === "Escape" && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col gap-3 rounded-2xl border-2 border-line bg-surface p-4">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-extrabold text-ink">Chọn ảnh</h2>
          <button
            type="button"
            onClick={onClose}
            className="ml-auto rounded-lg px-2 py-1 text-sm font-extrabold text-ink-faint hover:bg-surface-alt"
            aria-label="Đóng"
          >
            ✕
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo mô tả…"
            className="min-w-0 flex-1 rounded-xl border-2 border-line bg-surface px-3 py-2 text-sm font-semibold text-ink outline-none focus:border-info"
          />

          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/gif,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              // Xoá giá trị input để chọn lại đúng file vừa rồi vẫn kích hoạt
              // onChange — nếu không, tải lại sau khi sửa lỗi sẽ im lặng.
              e.target.value = "";
              if (file) upload(file);
            }}
          />

          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="rounded-xl border-b-4 border-primary-dark bg-primary px-4 py-2 text-xs font-extrabold uppercase tracking-wide text-white transition-[filter] hover:brightness-105 disabled:border-locked-dark disabled:bg-locked disabled:text-locked-ink"
          >
            {uploading ? "Đang tải…" : "Tải ảnh lên"}
          </button>
        </div>

        <p className="text-xs font-medium text-ink-faint">
          PNG, JPEG, GIF hoặc WebP · tối đa 2 MB · cạnh từ 32 đến 4096 px. Không nhận SVG.
        </p>

        <ErrorBox message={error} />

        {notice && (
          <p className="rounded-xl border-2 border-info bg-info-soft px-3 py-2 text-sm font-bold text-info-ink">
            {notice}
          </p>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto">
          {visible.length === 0 ? (
            <p className="rounded-2xl border-2 border-dashed border-line px-4 py-10 text-center text-sm font-bold text-ink-faint">
              {media.length === 0
                ? "Chưa có ảnh nào. Bấm “Tải ảnh lên” để thêm."
                : "Không có ảnh nào khớp."}
            </p>
          ) : (
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {visible.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => onPick(m.id)}
                    aria-current={m.id === value ? "true" : undefined}
                    className={[
                      "flex w-full flex-col items-center gap-1 rounded-xl border-2 p-2 transition-colors",
                      m.id === value
                        ? "border-info bg-info-soft"
                        : "border-line hover:border-info hover:bg-surface-alt",
                    ].join(" ")}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- ảnh tĩnh trong public/ */}
                    <img
                      src={m.url}
                      alt={m.altText ?? ""}
                      loading="lazy"
                      className="h-16 w-full object-contain"
                    />
                    <span className="w-full truncate text-center text-[11px] font-bold text-ink-muted">
                      {m.altText ?? m.url.split("/").pop()}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
