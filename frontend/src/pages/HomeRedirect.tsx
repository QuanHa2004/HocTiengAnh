import { Navigate } from "react-router";
import { PageLoader } from "@/components/PageState";
import { useSession } from "@/lib/session";

/** Cửa vào: đã đăng nhập thì vào thẳng cây bài học, chưa thì ra trang đăng nhập. */
export function HomeRedirect() {
  const { user } = useSession();
  if (user === undefined) return <PageLoader fullScreen />;
  return <Navigate to={user ? "/learn" : "/login"} replace />;
}
