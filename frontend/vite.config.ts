import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/**
 * Khi phát triển, Vite chuyển tiếp /api và ảnh tải lên sang Spring Boot. Trình
 * duyệt chỉ thấy MỘT origin (localhost:5173), nên cookie phiên SameSite=Lax và
 * cookie CSRF hoạt động y như khi triển khai thật sau reverse proxy — không cần
 * bật CORS ở backend.
 */
const backend = process.env.BACKEND_URL ?? "http://localhost:8080";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": backend,
      "/media/upload": backend,
    },
  },
  preview: {
    port: 4173,
    proxy: {
      "/api": backend,
      "/media/upload": backend,
    },
  },
});
