import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** Cửa vào: đã đăng nhập thì vào thẳng cây bài học, chưa thì ra trang đăng nhập. */
export default async function HomePage() {
  const user = await getCurrentUser();
  redirect(user ? "/learn" : "/login");
}
