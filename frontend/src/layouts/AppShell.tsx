import { useCallback, useEffect, useMemo, useState } from "react";
import { Outlet, useLocation } from "react-router";
import { NavRail } from "@/components/app/NavRail";
import { TopBar } from "@/components/app/TopBar";
import { api } from "@/lib/client/api";
import { canEditContent, useCurrentUser } from "@/lib/session";
import { ShellContext } from "@/lib/shell";
import type { HeaderStats } from "@/types/api";

/**
 * Khung chung của phần đã đăng nhập: thanh điều hướng + thanh tim/streak.
 *
 * Chỉ số header được nạp lại MỖI LẦN chuyển trang — tương đương việc layout
 * Server Component của bản Next.js cũ render lại theo từng request. Nhờ vậy học
 * xong một bài rồi quay về /learn là thấy ngay XP và streak mới.
 */
export function AppShell() {
  const user = useCurrentUser();
  const { pathname } = useLocation();
  const [stats, setStats] = useState<HeaderStats | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    api<HeaderStats>("/api/me/stats", { signal: controller.signal })
      .then(setStats)
      .catch(() => {
        // Header lỗi không nên chặn cả trang; lần chuyển trang sau sẽ thử lại.
      });
    return () => controller.abort();
  }, [pathname, version]);

  const reloadStats = useCallback(() => setVersion((v) => v + 1), []);
  const shell = useMemo(() => ({ stats, reloadStats }), [stats, reloadStats]);

  return (
    <ShellContext.Provider value={shell}>
      <div className="min-h-dvh lg:pl-60">
        <NavRail displayName={user.displayName ?? user.username} canEdit={canEditContent(user)} />

        <div className="mx-auto max-w-4xl px-4 pb-28 lg:pb-12">
          {/* `key` theo mốc hồi tim: server trả về con số mới thì TopBar được dựng
              lại và bộ đếm ngược khởi động lại từ đúng giá trị đó. */}
          {stats ? <TopBar key={stats.hearts.nextHeartAt ?? "full"} stats={stats} /> : <div className="h-[58px]" />}
          <Outlet />
        </div>
      </div>
    </ShellContext.Provider>
  );
}
