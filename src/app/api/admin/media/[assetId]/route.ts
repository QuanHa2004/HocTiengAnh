import { requireEditor } from "@/lib/auth";
import { ok, parseId, route } from "@/lib/http";
import { deleteUpload } from "@/lib/adminMedia";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ assetId: string }> };

/**
 * DELETE /api/admin/media/:id — xoá một ảnh đã tải lên.
 *
 * Trả 409 nếu ảnh còn được câu hỏi dùng, hoặc nếu đó là ảnh có sẵn trong repo.
 * Lý do ở src/lib/adminMedia.ts.
 */
export const DELETE = route(async (_request: Request, { params }: Params) => {
  await requireEditor();
  const assetId = parseId((await params).assetId, "assetId");

  await deleteUpload(assetId);
  return ok({ deleted: true });
});
