import { query, type Row } from "@/lib/db";

export interface MediaOption {
  id: number;
  url: string;
  altText: string | null;
}

interface MediaRow extends Row {
  id: number;
  storage_key: string;
  alt_text: string | null;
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
    `SELECT id, storage_key, alt_text
       FROM media_assets
      WHERE kind IN ('image','svg')
      ORDER BY id`,
  );

  const base = process.env.NEXT_PUBLIC_MEDIA_BASE_URL ?? "/media";
  return rows.map((m) => ({
    id: m.id,
    url: `${base}/${m.storage_key}`,
    altText: m.alt_text,
  }));
}
