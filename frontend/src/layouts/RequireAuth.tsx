import { Navigate, Outlet, useLocation } from "react-router";
import { PageLoader } from "@/components/PageState";
import { useSession } from "@/lib/session";

/** Chặn các trang cần đăng nhập. Chưa đăng nhập thì về /login. */
export function RequireAuth() {
  const { user } = useSession();
  const location = useLocation();

  if (user === undefined) return <PageLoader fullScreen />;
  if (user === null) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}
