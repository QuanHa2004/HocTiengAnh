import type { Metadata } from "next";
import { AuthForm } from "@/components/AuthForm";

export const metadata: Metadata = { title: "Đăng nhập · Học Tiếng Anh" };

export default function LoginPage() {
  return <AuthForm mode="login" />;
}
