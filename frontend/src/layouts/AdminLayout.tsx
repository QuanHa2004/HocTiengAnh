import { Link, Navigate, Outlet } from "react-router";
import { canEditContent, useCurrentUser } from "@/lib/session";
import { useTitle } from "@/lib/useTitle";

/**
 * Khung khu quản trị. Học viên thường bị đưa về /learn chứ không thấy trang báo
 * lỗi: với họ, khu quản trị đơn giản là không tồn tại.
 *
 * Đây CHỈ là lớp trải nghiệm. Chốt chặn thật là Spring Security:
 * /api/admin/** trả 403 cho mọi tài khoản không phải editor/admin.
 */
export function AdminLayout() {
  const user = useCurrentUser();
  useTitle("Quản trị nội dung · Học Tiếng Anh");

  if (!canEditContent(user)) return <Navigate to="/learn" replace />;

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="sticky top-0 z-40 border-b-2 border-line bg-surface">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
          <Link to="/admin" className="flex items-center gap-2">
            <span className="text-2xl" aria-hidden>
              🛠️
            </span>
            <span className="text-lg font-extrabold tracking-tight text-ink">Quản trị nội dung</span>
          </Link>

          <span className="rounded-full bg-xp-soft px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-xp-ink">
            {user.role === "admin" ? "Quản trị viên" : "Biên tập viên"}
          </span>

          <Link
            to="/learn"
            className="ml-auto rounded-xl border-2 border-line-strong px-3 py-1.5 text-xs font-extrabold uppercase tracking-wide text-ink-muted transition-colors hover:bg-surface-alt"
          >
            Về trang học
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
