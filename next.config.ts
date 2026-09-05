import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Ẩn huy hiệu Next.js Dev Tools nổi ở góc màn hình khi chạy `npm run dev`.
  // Nó che mất thanh điều hướng dưới đáy trên màn hình điện thoại. Lỗi biên
  // dịch và lỗi lúc chạy vẫn hiện bình thường; huy hiệu này chỉ là chỉ báo
  // tĩnh/động của route. Đổi lại thành `{ position: "top-right" }` nếu muốn
  // giữ nhưng dời đi chỗ khác.
  devIndicators: false,
};

export default nextConfig;
