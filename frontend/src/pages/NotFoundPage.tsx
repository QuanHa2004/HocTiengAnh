import { Link } from "react-router";
import { Mascot } from "@/components/Mascot";
import { Button } from "@/components/ui/Button";
import { useTitle } from "@/lib/useTitle";

export function NotFoundPage() {
  useTitle("Không tìm thấy · Học Tiếng Anh");
  return (
    <div className="grid min-h-dvh place-items-center px-5">
      <div className="flex max-w-sm flex-col items-center gap-3 text-center">
        <Mascot mood="think" size={110} />
        <h1 className="text-2xl font-extrabold text-ink">Không tìm thấy trang</h1>
        <p className="text-sm font-bold text-ink-muted">Đường dẫn này không tồn tại hoặc nội dung đã bị gỡ.</p>
        <Link to="/" className="mt-2">
          <Button size="lg">Về trang chủ</Button>
        </Link>
      </div>
    </div>
  );
}
