import { createContext, useContext } from "react";
import type { HeaderStats } from "@/types/api";

interface ShellValue {
  /** Chỉ số header (tim, XP, streak) — null khi đang tải lần đầu. */
  stats: HeaderStats | null;
  /** Nạp lại chỉ số sau một thao tác làm chúng thay đổi (đổi mục tiêu ngày...). */
  reloadStats: () => void;
}

export const ShellContext = createContext<ShellValue | null>(null);

/** Dữ liệu dùng chung của khung đã đăng nhập (AppShell). */
export function useShell(): ShellValue {
  const value = useContext(ShellContext);
  if (!value) throw new Error("useShell phai nam trong AppShell");
  return value;
}
