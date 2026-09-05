import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { canEditContent, getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Quản trị nội dung · Học Tiếng Anh" };

/**
 * Khung khu quản trị — ĐỒNG THỜI là chốt chặn quyền của toàn bộ /admin.
 *
 * Layout của App Router bọc mọi trang con, nên kiểm tra một lần ở đây là mọi
 * trang bên dưới đều được che. Nhưng đây CHỈ là lớp cho trải nghiệm: mỗi route
 * handler dưới /api/admin vẫn tự gọi requireEditor() riêng. Giấu nút bấm không
 * phải là phân quyền — người dùng vẫn gọi thẳng API được.
 *
 * Học viên thường bị đưa về /learn chứ không thấy trang báo lỗi: với họ, khu
 * quản trị đơn giản là không tồn tại.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canEditContent(user.role)) redirect("/learn");

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="sticky top-0 z-40 border-b-2 border-line bg-surface">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
          <Link href="/admin" className="flex items-center gap-2">
            <span className="text-2xl" aria-hidden>
              🛠️
            </span>
            <span className="text-lg font-extrabold tracking-tight text-ink">Quản trị nội dung</span>
          </Link>

          <span className="rounded-full bg-xp-soft px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-xp-ink">
            {user.role === "admin" ? "Quản trị viên" : "Biên tập viên"}
          </span>

          <Link
            href="/learn"
            className="ml-auto rounded-xl border-2 border-line-strong px-3 py-1.5 text-xs font-extrabold uppercase tracking-wide text-ink-muted transition-colors hover:bg-surface-alt"
          >
            Về trang học
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
    </div>
  );
}
