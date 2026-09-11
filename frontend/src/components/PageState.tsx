import { Link } from "react-router";
import { Mascot } from "@/components/Mascot";
import { Button } from "@/components/ui/Button";

/** Màn chờ khi dữ liệu trang đang tải. */
export function PageLoader({ fullScreen = false }: { fullScreen?: boolean }) {
  return (
    <div className={`grid place-items-center ${fullScreen ? "min-h-dvh" : "py-24"}`}>
      <div className="flex flex-col items-center gap-3">
        <Mascot mood="think" size={88} className="ht-bounce" />
        <p className="text-sm font-extrabold uppercase tracking-widest text-ink-faint">Đang tải…</p>
      </div>
    </div>
  );
}

/** Lỗi khi tải trang, kèm lối về. */
export function PageError({
  message,
  backTo = "/learn",
  backLabel = "Về trang học",
}: {
  message: string;
  backTo?: string;
  backLabel?: string;
}) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center gap-3 rounded-3xl border-2 border-line bg-surface px-6 py-12 text-center">
      <Mascot mood="sad" size={96} />
      <h2 className="text-xl font-extrabold text-ink">Có lỗi xảy ra</h2>
      <p className="text-sm font-bold text-ink-muted">{message}</p>
      <Link to={backTo} className="mt-2">
        <Button size="md">{backLabel}</Button>
      </Link>
    </div>
  );
}
