# Hướng dẫn cho agent

Monorepo ba phần, không còn Next.js:

- `backend/` — Spring Boot 4 (Java 21), kiến trúc **Spring Modulith**. Module = package con của `com.example.backend` (`shared`, `identity`, `media`, `content`, `learning`), mỗi module chia lớp `controller/ dto/ entity/ mapper/ repository/ service/` (+ `configuration/`). Chỉ dùng kiểu ở package gốc của module khác; không import `entity`/`repository`/`service` xuyên module. Chạy `./mvnw test` sau khi sửa — `ModularityTests` bắt vi phạm ranh giới; integration test (`*IntegrationTest`) dựng MySQL bằng Testcontainers nên **cần Docker đang chạy**.
- `frontend/` — React 19 + Vite + React Router 7 + Tailwind 4. Gọi API qua `src/lib/client/api.ts` (tự gắn header CSRF). Kiểm tra bằng `npm run typecheck && npm run lint`.
- `db/` — schema SQL là nguồn sự thật: migration **Flyway** ở `db/migration/` (`V1__`…`V10__`), backend tự chạy lúc khởi động; Hibernate chạy `ddl-auto: none`. Đổi schema = thêm file `Vn__` mới, KHÔNG sửa file đã chạy (Flyway so checksum). `scripts/` — dựng database, seed, smoke test (Node.js, `package.json` riêng trong thư mục đó).

Spring Boot 4 dùng **Jackson 3** (`tools.jackson.*`; annotation vẫn là `com.fasterxml.jackson.annotation`) và các starter đã tách module (`spring-boot-starter-webmvc`...). Kiểm tra API thật trong `~/.m2` trước khi đoán tên lớp.

Kiểm chứng thay đổi API end-to-end: chạy backend rồi `cd scripts && npm run smoke:all`.
