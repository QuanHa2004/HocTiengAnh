import { Link } from "react-router";
import { useLocation, useNavigate } from "react-router";
import {
  BookIcon,
  DumbbellIcon,
  GlobeIcon,
  LogoutIcon,
  PencilIcon,
  UserIcon,
} from "@/components/Icons";
import { api } from "@/lib/client/api";
import { useSession } from "@/lib/session";

const LINKS = [
  { href: "/learn", label: "Học", Icon: BookIcon },
  { href: "/practice", label: "Luyện tập", Icon: DumbbellIcon },
  { href: "/courses", label: "Khoá học", Icon: GlobeIcon },
  { href: "/profile", label: "Hồ sơ", Icon: UserIcon },
];

const ADMIN_LINK = { href: "/admin", label: "Soạn bài", Icon: PencilIcon };

/**
 * Điều hướng chính. Cùng một danh sách link, hai cách hiển thị:
 *   - màn hình lớn: cột dọc cố định bên trái
 *   - màn hình nhỏ: thanh tab dưới đáy, trong tầm ngón tay cái
 *
 * `canEdit` chỉ quyết định có VẼ link "Soạn bài" hay không. Quyền thật nằm ở
 * layout của /admin và ở requireEditor() trong từng route API — ẩn link đi
 * không phải là biện pháp bảo vệ.
 */
export function NavRail({
  displayName,
  canEdit = false,
}: {
  displayName: string;
  canEdit?: boolean;
}) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { setUser } = useSession();

  // Thanh tab dưới đáy chỉ vừa 4 mục trên màn hình hẹp, nên link soạn bài chỉ
  // thêm vào cột dọc ở desktop — nơi người soạn thực sự ngồi làm việc.
  const railLinks = canEdit ? [...LINKS, ADMIN_LINK] : LINKS;

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    setUser(null);
    navigate("/login");
  }

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
      {/* ----- Cột dọc (desktop) ----- */}
      <nav className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r-2 border-line bg-surface px-4 py-6 lg:flex">
        <Link to="/learn" className="mb-8 flex items-center gap-2 px-2">
          <span className="text-3xl" aria-hidden>
            🦉
          </span>
          <span className="text-xl font-extrabold tracking-tight text-primary">
            HọcTiếngAnh
          </span>
        </Link>

        <ul className="flex flex-1 flex-col gap-1.5">
          {railLinks.map(({ href, label, Icon }) => (
            <li key={href}>
              <Link
                to={href}
                aria-current={isActive(href) ? "page" : undefined}
                className={[
                  "flex items-center gap-3 rounded-2xl border-2 px-3 py-3 text-sm font-extrabold uppercase tracking-wide transition-colors",
                  isActive(href)
                    ? "border-info bg-info-soft text-info-ink"
                    : "border-transparent text-ink-muted hover:bg-surface-alt",
                ].join(" ")}
              >
                <Icon width={26} height={26} />
                {label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="border-t-2 border-line pt-3">
          <p className="truncate px-3 pb-2 text-xs font-bold text-ink-faint">{displayName}</p>
          <button
            onClick={logout}
            className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-sm font-extrabold uppercase tracking-wide text-ink-muted transition-colors hover:bg-danger-soft hover:text-danger-ink"
          >
            <LogoutIcon width={24} height={24} />
            Đăng xuất
          </button>
        </div>
      </nav>

      {/* ----- Thanh tab (mobile) ----- */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        <ul className="flex">
          {LINKS.map(({ href, label, Icon }) => (
            <li key={href} className="flex-1">
              <Link
                to={href}
                aria-current={isActive(href) ? "page" : undefined}
                className={[
                  "flex flex-col items-center gap-1 py-2.5 text-[11px] font-extrabold uppercase transition-colors",
                  isActive(href) ? "text-info" : "text-ink-faint",
                ].join(" ")}
              >
                <Icon width={26} height={26} />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
