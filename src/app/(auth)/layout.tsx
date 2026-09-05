import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** Khung cho trang đăng nhập / đăng ký. Đã đăng nhập rồi thì không vào lại đây. */
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getCurrentUser()) redirect("/learn");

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
        {children}
      </div>
    </main>
  );
}
