import { createHash } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ResultSetHeader } from "mysql2";
import { execute, query, queryOne, type Row } from "@/lib/db";
import { ApiError } from "@/lib/http";
import { readImageMeta } from "@/lib/imageMeta";

export interface MediaOption {
  id: number;
  url: string;
  altText: string | null;
  width: number | null;
  height: number | null;
  isUpload: boolean;
}

interface MediaRow extends Row {
  id: number;
  storage_key: string;
  alt_text: string | null;
  width: number | null;
  height: number | null;
}

/** Ảnh tối đa 2 MB — đủ cho một hình minh hoạ, đủ nhỏ để không phải phân mảnh request. */
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

/** Ảnh quá nhỏ thì vỡ trên màn hình lớn; quá to thì tốn băng thông vô ích. */
const MIN_DIMENSION = 32;
const MAX_DIMENSION = 4096;

/** Thư mục chứa ảnh tải lên, tách khỏi ảnh có sẵn trong repo. */
const UPLOAD_PREFIX = "upload";

function mediaRoot(): string {
  return path.join(process.cwd(), "public", "media");
}

function publicUrl(storageKey: string): string {
  const base = process.env.NEXT_PUBLIC_MEDIA_BASE_URL ?? "/media";
  return `${base}/${storageKey}`;
}

function toOption(m: MediaRow): MediaOption {
  return {
    id: m.id,
    url: publicUrl(m.storage_key),
    altText: m.alt_text,
    width: m.width,
    height: m.height,
    isUpload: m.storage_key.startsWith(`${UPLOAD_PREFIX}/`),
  };
}

/**
 * Danh sách ảnh dùng cho câu "chọn hình".
 *
 * `media_assets.storage_key` cố ý KHÔNG chứa tên miền (xem 01_content.sql), nên
 * đường dẫn đầy đủ được ghép ở đây từ NEXT_PUBLIC_MEDIA_BASE_URL. Đổi sang S3
 * hay R2 sau này chỉ cần đổi biến môi trường, không phải sửa dữ liệu.
 */
export async function loadMediaOptions(): Promise<MediaOption[]> {
  const rows = await query<MediaRow>(
    `SELECT id, storage_key, alt_text, width, height
       FROM media_assets
      WHERE kind IN ('image','svg')
      ORDER BY id DESC`,
  );
  return rows.map(toOption);
}

export interface SavedUpload {
  asset: MediaOption;
  /** true khi file trùng với ảnh đã có — không ghi thêm bản sao. */
  deduplicated: boolean;
}

/**
 * Nhận một file từ form, kiểm tra, ghi xuống đĩa và tạo hàng media_assets.
 *
 * Ba điểm đáng chú ý:
 *
 * 1. **Tên file do server đặt, lấy từ mã băm nội dung.** Tên người dùng gửi lên
 *    bị bỏ hoàn toàn. Một cái tên như `../../../.env` mà được dùng để ghép
 *    đường dẫn thì ghi đè được file ngoài thư mục media; lấy mã băm làm tên
 *    khiến cả lớp lỗi đó không tồn tại.
 *
 * 2. **Khử trùng lặp bằng checksum.** Cột `media_assets.checksum` đã có sẵn
 *    trong schema từ đầu đúng cho việc này. Người soạn hay tải lại cùng một
 *    hình cho nhiều câu hỏi; trùng thì trả về hàng cũ thay vì nhân bản file.
 *
 * 3. **Định dạng được xác định từ nội dung**, không từ `file.type` hay đuôi
 *    file — cả hai đều do trình duyệt gửi lên. Xem src/lib/imageMeta.ts.
 */
export async function saveUpload(file: File, altText: string | null): Promise<SavedUpload> {
  if (file.size === 0) throw ApiError.badRequest("File rong");
  if (file.size > MAX_UPLOAD_BYTES) {
    throw ApiError.badRequest(
      `Anh toi da ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} MB (file nay ${Math.round(file.size / 1024)} KB)`,
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const meta = readImageMeta(buffer);

  if (!meta) {
    throw ApiError.badRequest(
      "File khong phai anh PNG, JPEG, GIF hoac WebP hop le. Anh SVG khong duoc chap nhan.",
    );
  }

  if (
    meta.width < MIN_DIMENSION ||
    meta.height < MIN_DIMENSION ||
    meta.width > MAX_DIMENSION ||
    meta.height > MAX_DIMENSION
  ) {
    throw ApiError.badRequest(
      `Kich thuoc anh phai trong khoang ${MIN_DIMENSION}-${MAX_DIMENSION} px (anh nay ${meta.width}x${meta.height})`,
    );
  }

  const checksum = createHash("sha256").update(buffer).digest("hex");

  const existing = await queryOne<MediaRow>(
    `SELECT id, storage_key, alt_text, width, height
       FROM media_assets WHERE checksum = ? LIMIT 1`,
    [checksum],
  );
  if (existing) {
    return { asset: toOption(existing), deduplicated: true };
  }

  const storageKey = `${UPLOAD_PREFIX}/${checksum}.${meta.extension}`;
  const absolute = path.join(mediaRoot(), UPLOAD_PREFIX, `${checksum}.${meta.extension}`);

  await mkdir(path.dirname(absolute), { recursive: true });
  await writeFile(absolute, buffer);

  try {
    const result = await execute(
      `INSERT INTO media_assets
         (kind, storage_key, mime_type, bytes, width, height, alt_text, checksum)
       VALUES ('image', ?, ?, ?, ?, ?, ?, ?)`,
      [storageKey, meta.mimeType, buffer.length, meta.width, meta.height, altText, checksum],
    );

    return {
      asset: {
        id: (result as ResultSetHeader).insertId,
        url: publicUrl(storageKey),
        altText,
        width: meta.width,
        height: meta.height,
        isUpload: true,
      },
      deduplicated: false,
    };
  } catch (error) {
    // Ghi được file nhưng không ghi được hàng database -> xoá file đi, nếu
    // không thư mục sẽ đầy dần những file không ai tham chiếu tới.
    await unlink(absolute).catch(() => {});
    throw error;
  }
}

/**
 * Xoá một ảnh đã tải lên.
 *
 * Chặn nếu còn câu hỏi nào đang dùng. Khoá ngoại của `exercise_options` để
 * ON DELETE SET NULL, nghĩa là xoá ảnh sẽ âm thầm biến lựa chọn thành ô trống
 * mà người soạn không hay — câu hỏi vẫn "hợp lệ" với database nhưng người học
 * nhìn thấy một ô rỗng không bấm được.
 *
 * Chỉ cho xoá ảnh đã tải lên. Ảnh có sẵn trong repo do `db/seed` khai báo: xoá
 * hàng đi thì lần chạy `npm run db:setup` sau lại tạo lại, còn file thì mất.
 */
export async function deleteUpload(assetId: number): Promise<void> {
  const asset = await queryOne<Row & { storage_key: string }>(
    `SELECT storage_key FROM media_assets WHERE id = ?`,
    [assetId],
  );
  if (!asset) throw ApiError.notFound("Khong tim thay anh");

  if (!asset.storage_key.startsWith(`${UPLOAD_PREFIX}/`)) {
    throw ApiError.conflict("Chi xoa duoc anh da tai len, khong xoa duoc anh co san");
  }

  const used = await queryOne<Row & { total: number }>(
    `SELECT (SELECT COUNT(*) FROM exercise_options WHERE image_asset_id = ?)
          + (SELECT COUNT(*) FROM exercises        WHERE image_asset_id = ?)
          + (SELECT COUNT(*) FROM units            WHERE icon_asset_id  = ?)
          + (SELECT COUNT(*) FROM courses          WHERE icon_asset_id  = ?) AS total`,
    [assetId, assetId, assetId, assetId],
  );
  if (Number(used?.total ?? 0) > 0) {
    throw ApiError.conflict("Anh dang duoc dung trong cau hoi. Hay doi anh khac truoc khi xoa.");
  }

  await execute(`DELETE FROM media_assets WHERE id = ?`, [assetId]);

  // Xoá hàng trước rồi mới xoá file: nếu xoá file lỗi thì chỉ còn một file
  // thừa nằm im, còn nếu làm ngược lại thì database trỏ tới file không tồn tại.
  await unlink(path.join(mediaRoot(), asset.storage_key)).catch(() => {});
}
