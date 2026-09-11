import { useNavigate } from "react-router";
import { Link } from "react-router";
import { useState, type FormEvent } from "react";
import { Mascot } from "@/components/Mascot";
import { Button } from "@/components/ui/Button";
import { ApiClientError, api } from "@/lib/client/api";
import { useSession } from "@/lib/session";

type Mode = "login" | "register";

const FIELD =
  "w-full h-13 rounded-2xl border-2 border-line bg-surface-alt px-4 text-[15px] font-semibold text-ink " +
  "placeholder:text-ink-faint placeholder:font-semibold " +
  "focus:border-info focus:bg-surface outline-none transition-colors";

export function AuthForm({ mode }: { mode: Mode }) {
  const navigate = useNavigate();
  const { refresh } = useSession();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [identifier, setIdentifier] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setPending(true);

    try {
      if (mode === "login") {
        await api("/api/auth/login", {
          method: "POST",
          body: { identifier, password },
        });
      } else {
        await api("/api/auth/register", {
          method: "POST",
          body: {
            email,
            username,
            password,
            // Gửi múi giờ thật của trình duyệt: streak được chấm theo lịch của
            // chính người học, không theo giờ máy chủ.
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            courseId: 1,
          },
        });
      }

      // Nap lai nguoi dung truoc khi chuyen trang: khung da dang nhap doc tu day.
      await refresh();
      navigate("/learn");
    } catch (err) {
      if (err instanceof ApiClientError) {
        const issues = (err.details as { issues?: { message: string }[] } | undefined)?.issues;
        setError(issues?.[0]?.message ?? err.message);
      } else {
        setError("Không kết nối được máy chủ");
      }
      setPending(false);
    }
  }

  return (
    <div className="w-full max-w-sm">
      <div className="mb-6 flex flex-col items-center text-center">
        <Mascot mood="happy" size={92} className="ht-bounce" />
        <h1 className="mt-3 text-2xl font-extrabold text-ink">
          {mode === "login" ? "Chào mừng trở lại!" : "Bắt đầu học thôi!"}
        </h1>
        <p className="mt-1 text-sm font-semibold text-ink-muted">
          {mode === "login"
            ? "Chuỗi ngày học của bạn đang chờ đấy."
            : "Miễn phí, vui, và chỉ 5 phút mỗi ngày."}
        </p>
      </div>

      <form onSubmit={submit} className="flex flex-col gap-3">
        {mode === "login" ? (
          <input
            className={FIELD}
            placeholder="Email hoặc tên đăng nhập"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            autoComplete="username"
            required
          />
        ) : (
          <>
            <input
              className={FIELD}
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
            <input
              className={FIELD}
              placeholder="Tên đăng nhập"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              minLength={3}
              required
            />
          </>
        )}

        <input
          className={FIELD}
          type="password"
          placeholder="Mật khẩu"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          minLength={mode === "register" ? 8 : undefined}
          required
        />

        {error && (
          <p
            role="alert"
            className="ht-fade-in rounded-xl bg-danger-soft px-4 py-3 text-sm font-bold text-danger-ink"
          >
            {error}
          </p>
        )}

        <Button type="submit" size="lg" fullWidth disabled={pending} className="mt-2">
          {pending ? "Đang xử lý…" : mode === "login" ? "Đăng nhập" : "Tạo tài khoản"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm font-semibold text-ink-muted">
        {mode === "login" ? "Chưa có tài khoản? " : "Đã có tài khoản? "}
        <Link
          to={mode === "login" ? "/register" : "/login"}
          className="font-extrabold text-info hover:underline"
        >
          {mode === "login" ? "Đăng ký" : "Đăng nhập"}
        </Link>
      </p>
    </div>
  );
}
