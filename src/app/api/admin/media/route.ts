import { requireEditor } from "@/lib/auth";
import { query, type Row } from "@/lib/db";
import { ApiError, ok, route } from "@/lib/http";
import { saveUpload } from "@/lib/adminMedia";

export const dynamic = "force-dynamic";

interface MediaRow extends Row {
  id: number;
  storage_key: string;
  alt_text: string | null;
  width: number | null;
  height: number | null;
}

/** GET /api/admin/media — ảnh để chọn khi soạn câu "chọn hình". */
export const GET = route(async (request: Request) => {
  await requireEditor();

  const q = new URL(request.url).searchParams.get("q")?.trim();
  const rows = await query<MediaRow>(
    `SELECT id, storage_key, alt_text, width, height
       FROM media_assets
      WHERE kind IN ('image','svg')
        AND (? IS NULL OR storage_key LIKE ? OR alt_text LIKE ?)
      ORDER BY id DESC
      LIMIT 200`,
    [q ?? null, `%${q ?? ""}%`, `%${q ?? ""}%`],
  );

  const base = process.env.NEXT_PUBLIC_MEDIA_BASE_URL ?? "/media";

  return ok({
    media: rows.map((m) => ({
      id: m.id,
      url: `${base}/${m.storage_key}`,
      altText: m.alt_text,
      width: m.width,
      height: m.height,
      isUpload: m.storage_key.startsWith("upload/"),
    })),
  });
});

/**
 * POST /api/admin/media — tải ảnh lên (multipart/form-data).
 *
 * Trường `file` bắt buộc, `altText` tuỳ chọn.
 *
 * CHỈ NHẬN PNG, JPEG, GIF, WEBP — CỐ Ý KHÔNG NHẬN SVG
 * SVG là XML, và XML đó chạy được `<script>`. Ảnh ở đây được phục vụ từ chính
 * origin của ứng dụng (`/media/...`), nên một file SVG có script, khi ai đó mở
 * thẳng đường dẫn ảnh, sẽ chạy trong ngữ cảnh của trang — đọc được cookie phiên
 * của người đang đăng nhập. Đó là XSS lưu trữ, và người tải lên không nhất
 * thiết là người đáng tin tuyệt đối: `editor` được thêm nội dung, không có
 * nghĩa là được chạy mã trên trình duyệt của người khác.
 *
 * Các file SVG đang có trong `public/media/img/` là chuyện khác — chúng nằm
 * trong repo, đi qua code review, không phải do form nhận vào.
 *
 * Muốn nhận SVG thì phải làm sạch bằng một thư viện chuyên dụng (DOMPurify với
 * cấu hình SVG) hoặc phục vụ ảnh từ một origin riêng — cả hai đều là việc lớn
 * hơn nhiều so với chỉ nới danh sách định dạng.
 */
export const POST = route(async (request: Request) => {
  await requireEditor();

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.includes("multipart/form-data")) {
    throw ApiError.badRequest("Yeu cau phai la multipart/form-data");
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    throw ApiError.badRequest("Khong doc duoc du lieu form");
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    throw ApiError.badRequest("Thieu truong 'file'");
  }

  const rawAlt = form.get("altText");
  const altText = typeof rawAlt === "string" && rawAlt.trim() ? rawAlt.trim().slice(0, 255) : null;

  const { asset, deduplicated } = await saveUpload(file, altText);

  // 200 chứ không 201 khi trùng: không có tài nguyên mới nào được tạo ra.
  return ok({ asset, deduplicated }, deduplicated ? 200 : 201);
});
