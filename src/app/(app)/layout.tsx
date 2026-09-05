import { redirect } from "next/navigation";
import { NavRail } from "@/components/app/NavRail";
import { TopBar } from "@/components/app/TopBar";
import { canEditContent, getCurrentUser } from "@/lib/auth";
import { getHeaderStats } from "@/lib/stats";

export const dynamic = "force-dynamic";

/**
 * Khung chung của phần đã đăng nhập.
 *
 * Chỉ số header được lấy THẲNG từ database ở Server Component này, không gọi
 * vòng qua /api/me/stats — bớt một chặng HTTP cho mỗi lần điều hướng.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const stats = await getHeaderStats(user);

  return (
    <div className="min-h-dvh lg:pl-60">
      <NavRail
        displayName={stats.user.displayName ?? stats.user.username}
        canEdit={canEditContent(user.role)}
      />

      <div className="mx-auto max-w-4xl px-4 pb-28 lg:pb-12">
        {/* `key` theo mốc hồi tim: server trả về con số mới thì TopBar được dựng
            lại và bộ đếm ngược khởi động lại từ đúng giá trị đó. */}
        <TopBar key={stats.hearts.nextHeartAt ?? "full"} stats={stats} />
        {children}
      </div>
    </div>
  );
}
