import { Navigate, Outlet } from "react-router";
import { PageLoader } from "@/components/PageState";
import { useSession } from "@/lib/session";

/** Khung cho trang đăng nhập / đăng ký. Đã đăng nhập rồi thì không vào lại đây. */
export function AuthLayout() {
  const { user } = useSession();

  if (user === undefined) return <PageLoader fullScreen />;
  if (user) return <Navigate to="/learn" replace />;

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden px-5 py-10">
      {/* Hai mảng màu mờ làm nền, đủ nhẹ để không cạnh tranh với nội dung */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-32 -left-24 h-80 w-80 rounded-full bg-primary opacity-[0.13] blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-32 -right-24 h-80 w-80 rounded-full bg-info opacity-[0.13] blur-3xl"
      />
      <div className="relative z-10 w-full max-w-sm rounded-3xl border-2 border-line bg-surface p-7 shadow-sm">
        <Outlet />
      </div>
    </main>
  );
}
