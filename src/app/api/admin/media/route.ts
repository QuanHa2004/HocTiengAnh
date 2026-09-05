import { requireEditor } from "@/lib/auth";
import { query, type Row } from "@/lib/db";
import { ok, route } from "@/lib/http";

export const dynamic = "force-dynamic";

interface MediaRow extends Row {
  id: number;
  storage_key: string;
  alt_text: string | null;
  kind: string;
}

/**
 * GET /api/admin/media — danh sách ảnh để chọn khi soạn câu "chọn hình".
 *
 * Dự án chưa có chức năng tải ảnh lên: ảnh nằm sẵn trong public/media và được
 * khai báo ở db/seed. Endpoint này chỉ liệt kê những gì đã có, đủ để soạn câu
 * picture_selection mà không phải mở database lên tra id.
 */
export const GET = route(async (request: Request) => {
  await requireEditor();

  const q = new URL(request.url).searchParams.get("q")?.trim();
  const rows = await query<MediaRow>(
    `SELECT id, storage_key, alt_text, kind
       FROM media_assets
      WHERE kind IN ('image','svg')
        AND (? IS NULL OR storage_key LIKE ? OR alt_text LIKE ?)
      ORDER BY id
      LIMIT 200`,
    [q ?? null, `%${q ?? ""}%`, `%${q ?? ""}%`],
  );

  const base = process.env.NEXT_PUBLIC_MEDIA_BASE_URL ?? "/media";

  return ok({
    media: rows.map((m) => ({
      id: m.id,
      url: `${base}/${m.storage_key}`,
      altText: m.alt_text,
    })),
  });
});
