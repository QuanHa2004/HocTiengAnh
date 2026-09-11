import { AuthForm } from "@/components/AuthForm";
import { useTitle } from "@/lib/useTitle";

export function LoginPage() {
  useTitle("Đăng nhập · Học Tiếng Anh");
  return <AuthForm mode="login" />;
}

export function RegisterPage() {
  useTitle("Đăng ký · Học Tiếng Anh");
  return <AuthForm mode="register" />;
}
