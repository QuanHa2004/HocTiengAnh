import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "@/lib/client/api";
import type { AuthUser } from "@/types/api";

interface SessionValue {
  /** undefined = đang hỏi server; null = chưa đăng nhập. */
  user: AuthUser | null | undefined;
  /** Hỏi lại server ai đang đăng nhập (sau đăng nhập, đổi khoá học...). */
  refresh: () => Promise<AuthUser | null>;
  setUser: (user: AuthUser | null) => void;
}

const SessionContext = createContext<SessionValue | null>(null);

/**
 * Người đang đăng nhập, dùng chung cho cả ứng dụng.
 *
 * Cookie phiên là HttpOnly nên JavaScript không đọc được — cách duy nhất để biết
 * đã đăng nhập hay chưa là hỏi GET /api/auth/me. Request đầu tiên này cũng khiến
 * backend phát cookie XSRF-TOKEN, nên mọi POST sau đó đều có sẵn token CSRF.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null | undefined>(undefined);

  const refresh = useCallback(async () => {
    try {
      const data = await api<{ user: AuthUser | null }>("/api/auth/me");
      setUser(data.user);
      return data.user;
    } catch {
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- nạp dữ liệu ban đầu từ server
    void refresh();
  }, [refresh]);

  const value = useMemo(() => ({ user, refresh, setUser }), [user, refresh]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession phai nam trong SessionProvider");
  return value;
}

/** Chỉ dùng bên trong các route đã chặn đăng nhập (RequireAuth). */
export function useCurrentUser(): AuthUser {
  const { user } = useSession();
  if (!user) throw new Error("useCurrentUser chi dung sau RequireAuth");
  return user;
}

export const canEditContent = (user: AuthUser | null | undefined) =>
  user?.role === "editor" || user?.role === "admin";
