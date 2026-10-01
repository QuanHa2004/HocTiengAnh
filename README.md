# Học Tiếng Anh

Web học tiếng Anh theo mô hình Duolingo: cây bài học zigzag, tim, XP, chuỗi ngày học, 4 dạng bài tập tương tác, khu soạn nội dung cho quản trị viên.

| | |
|---|---|
| **Backend** (`backend/`) | Java 21 · Spring Boot 4 · **Spring Modulith** · Spring Security · Spring Data JPA (Hibernate) · MapStruct · Lombok |
| **Frontend** (`frontend/`) | React 19 · TypeScript · Vite · React Router · Tailwind 4 |
| **Database** (`db/`) | MySQL 8 |

---

## Yêu cầu

| Phần mềm | Phiên bản | Ghi chú |
|---|---|---|
| JDK | 21 | Maven không cần cài — dùng `./mvnw` có sẵn |
| Node.js | 20.19 trở lên | cho frontend và các script database |
| MySQL | 8.0 trở lên | cần 8.0 vì dùng CHECK constraint, JSON, window function |

---

## Chạy nhanh bằng Docker

Chỉ cần Docker — không phải cài JDK, Node hay MySQL.

```bash
cp .env.docker.example .env      # rồi đổi ba mật khẩu trong .env
docker compose up --build
```

Mở <http://localhost:8088> và đăng nhập quản trị bằng `ADMIN_USERNAME` / `ADMIN_PASSWORD` đã đặt trong `.env`.

| Dịch vụ | Vai trò |
|---|---|
| `mysql` | MySQL 8; chỉ tạo database trống — bảng và dữ liệu mẫu do Flyway trong backend dựng |
| `backend` | Spring Boot; tự tạo tài khoản quản trị từ biến môi trường |
| `frontend` | Nginx phục vụ bản build React và chuyển `/api` sang backend — dịch vụ duy nhất mở cổng ra ngoài |

- **Tài khoản quản trị lấy từ biến môi trường**, không có mật khẩu mặc định. Đổi `ADMIN_PASSWORD` rồi `docker compose up -d` là mật khẩu đổi theo và các phiên đăng nhập cũ của tài khoản đó bị thu hồi. Mật khẩu tối thiểu 8 ký tự — ngắn hơn thì backend dừng khởi động kèm lời giải thích.
- Dữ liệu MySQL và ảnh tải lên nằm trong volume nên còn nguyên qua các lần `docker compose down`. Muốn dựng lại từ đầu: `docker compose down -v`.
- Schema do Flyway trong backend quản lý: thêm migration mới vào `db/migration/` rồi `docker compose up --build -d` là database đang có được nâng cấp, dữ liệu giữ nguyên.

Ba biến `ADMIN_*` cũng dùng được khi chạy backend trực tiếp (đặt trong `.env.local`), thay cho `npm run seed:admin`.

---

## Chạy lần đầu

### 1. Khai báo kết nối MySQL

```bash
cp .env.example .env.local      # rồi điền DB_PASSWORD
```

```ini
# .env.local — dùng chung cho backend và scripts/
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=          # <- điền mật khẩu MySQL của bạn
DB_NAME=hoctienganh
DB_POOL_SIZE=10
SESSION_TTL_DAYS=30
```

`.env.local` đã nằm trong `.gitignore`. Spring Boot tự đọc file này (`spring.config.import` trong `application.yaml`), không cần export biến môi trường.

### 2. Database: Flyway tự dựng

Không cần bước nào. Lần đầu chạy backend (bước 3), nó tự tạo database `hoctienganh` nếu chưa có, rồi **Flyway** chạy các file trong `db/migration/` (`V1__init.sql` … `V10__seed_more_courses.sql`): **21 bảng, 3 view, 3 khoá học, 57 bài, 220 câu hỏi**. Mỗi file đã chạy được ghi vào bảng `flyway_schema_history` và không bao giờ chạy lại.

Tài khoản quản trị: thêm `ADMIN_PASSWORD=...` (tối thiểu 8 ký tự) vào `.env.local` thì backend tự tạo `admin` lúc khởi động. Hoặc, sau khi backend đã chạy một lần: `cd scripts && npm install && npm run seed:admin` để có `admin` / `123456`.

**Đổi schema:** thêm file mới `db/migration/V11__mo_ta.sql` — KHÔNG sửa file đã chạy (Flyway so checksum và từ chối khởi động nếu file cũ bị đổi).

**Database có sẵn từ trước khi dùng Flyway** (dựng bằng `db:setup` bản cũ): Flyway đánh dấu nó là phiên bản 10 (*baseline*) và không chạy lại gì.

| Khoá | Nội dung | Quy mô |
|---|---|---|
| Tiếng Anh cho người Việt | Chào hỏi, gia đình, số đếm, màu sắc, đồ ăn | 7 phần · 27 bài · 100 câu |
| Tiếng Anh A2 — Giao tiếp hằng ngày | Thói quen, giờ giấc, nhà hàng, mua sắm, thời tiết | 5 phần · 15 bài · 60 câu |
| Tiếng Anh B1 — Công việc & Du lịch | Văn phòng, email, họp, sân bay, khách sạn | 5 phần · 15 bài · 60 câu |

### 3. Chạy backend

```bash
cd backend
./mvnw spring-boot:run          # http://localhost:8080   (Windows: mvnw.cmd spring-boot:run)
```

### 4. Chạy frontend (cửa sổ terminal khác)

```bash
cd frontend
npm install
npm run dev                     # http://localhost:5173
```

Mở **http://localhost:5173**, đăng nhập `admin` / `123456` — tài khoản này vừa học được vừa soạn được nội dung. Vite chuyển tiếp `/api` và `/media/upload` sang backend, nên trình duyệt chỉ thấy một origin: cookie phiên và CSRF hoạt động y như khi triển khai thật.

Muốn thử góc nhìn học viên thường thì bấm **Đăng ký**, hoặc (khi backend đang chạy):

```bash
cd scripts
npm run seed:demo               # tài khoản học viên: demo / demo12345
```

---

## Kiến trúc backend

Spring Modulith: mỗi package con của `com.example.backend` là một **module**, bên trong chia lớp giống nhau.

```
backend/src/main/java/com/example/backend/
├── shared/      lỗi API dùng chung, PATCH helper, tiện ích (module OPEN)
├── identity/    tài khoản, phiên đăng nhập, hồ sơ, cài đặt + cấu hình Spring Security
├── media/       kho ảnh, tải ảnh lên, phục vụ /media/upload/**
├── content/     khoá học → chặng → phần → bài → câu hỏi, toàn bộ /api/admin
└── learning/    ghi danh, cây bài học, phiên học, chấm bài, tim, XP, streak

mỗi module:  controller/  dto/  entity/  mapper/  repository/  service/  (configuration/)
             + các kiểu ở package gốc = API công khai cho module khác
```

```mermaid
flowchart LR
    learning --> content --> media
    learning --> identity
    learning -. "sự kiện UserRegistered,<br/>CurrentCourseChanged" .-> identity
    identity & content & media & learning --> shared
```

- **Ranh giới được kiểm bằng test**: `ModularityTests` gọi `ApplicationModules.verify()` — có vòng phụ thuộc, hoặc một module chạm vào `entity`/`repository`/`service` của module khác, là build hỏng.
- **Đảo phụ thuộc thay vì vòng**: xoá khoá học cần hỏi "đã có ai học chưa" (dữ liệu của `learning`), xoá ảnh cần hỏi "câu nào đang dùng" (dữ liệu của `content`). Module cần hỏi khai báo interface (`LearnerActivityProbe`, `MediaUsageProbe`), module có dữ liệu cài đặt.
- **Bảo mật**: cookie phiên HttpOnly (DB chỉ lưu SHA-256 của token, thu hồi được ngay), CSRF kiểu SPA (`XSRF-TOKEN` → `X-XSRF-TOKEN`), phân quyền `/api/admin/**` tập trung ở `SecurityConfig`, mật khẩu scrypt tương thích bản Node.js cũ.
- **Tính đúng khi có tranh chấp**: chốt bài và trừ tim chạy trong `@Transactional` với `SELECT … FOR UPDATE`, chống cộng XP hai lần khi mở hai tab hoặc mạng retry.

Chi tiết: [`docs/API.md`](docs/API.md) mục 8.

---

## Các lệnh

**Backend** (`cd backend`)

| Lệnh | Tác dụng |
|---|---|
| `./mvnw spring-boot:run` | Chạy API ở cổng 8080 |
| `./mvnw test` | Kiểm tra ranh giới module, unit test và integration test trên MySQL trong Docker (Testcontainers — cần Docker đang chạy, không cần MySQL cài sẵn); sơ đồ module sinh ra ở `target/spring-modulith-docs/` |
| `./mvnw package` | Build `target/backend-0.0.1-SNAPSHOT.jar` |

**Frontend** (`cd frontend`)

| Lệnh | Tác dụng |
|---|---|
| `npm run dev` | Dev server có hot reload, cổng 5173 |
| `npm run build` | Kiểm tra kiểu + build ra `dist/` |
| `npm run typecheck` · `npm run lint` | TypeScript · ESLint |

**Database & kiểm thử** (`cd scripts`)

| Lệnh | Tác dụng |
|---|---|
| `npm run db:setup` | Tạo database trống nếu chưa có (bảng do Flyway dựng khi backend khởi động) |
| `npm run db:reset` | **XOÁ** database, tạo lại rỗng — lần chạy backend kế tiếp Flyway dựng lại từ đầu. Mất hết dữ liệu người dùng |
| `npm run seed:admin` | Tạo lại `admin` / `123456`, hoặc đặt lại mật khẩu của nó |
| `npm run seed:demo` | Tạo học viên `demo` / `demo12345` (cần backend đang chạy) |
| `npm run role` | Xem hoặc đổi quyền: `npm run role -- demo admin` |
| `npm run smoke:all` | 161 kiểm tra end-to-end trên API (cần backend đang chạy) |
| `npm run smoke` · `smoke:admin` · `smoke:upload` | Từng bộ: học viên (68) · quản trị (56) · tải ảnh (37) |
| `npm run check:content` | Kiểm tra tính toàn vẹn nội dung học (chỉ cần database) |

Smoke test mặc định gọi `http://localhost:8080`; muốn đi qua proxy Vite thì đặt `API_BASE=http://localhost:5173`.

```bash
curl http://localhost:8080/api/health
# {"status":"healthy","database":"up","latencyMs":1}
```

---

## Soạn nội dung

Đăng nhập tài khoản editor/admin, mục **Soạn bài** hiện ở thanh điều hướng bên trái (màn hình lớn), dẫn tới `/admin`: tạo khoá học, thêm chặng → phần → bài, soạn câu hỏi cả 4 dạng, tải ảnh, gắn câu vào bài.

```bash
cd scripts
npm run role                   # xem ai đang có quyền
npm run role -- demo admin     # cấp quyền cho tài khoản "demo"
npm run role -- demo learner   # thu hồi
```

Vai trò được đọc lại từ database ở **mỗi request**, nên cấp/thu hồi quyền có hiệu lực ngay, không cần đăng nhập lại. Không có endpoint "tự phong admin" — cấp quyền buộc phải qua database.

**Mật khẩu `123456` chỉ dành cho máy của bạn** — nó ngắn hơn mức tối thiểu 8 ký tự của form đăng ký nên được ghi thẳng vào database. Đổi trước khi đưa lên máy chủ thật.

---

## Triển khai

- **Frontend**: `npm run build` ra `frontend/dist/` (file tĩnh). Đặt sau một reverse proxy (Nginx…) cùng tên miền với backend, chuyển `/api/**` và `/media/upload/**` sang Spring Boot — giữ một origin để cookie SameSite và CSRF hoạt động mà không cần mở CORS.
- **Backend**: đặt `SECURE_COOKIE=true` khi chạy HTTPS. Các biến khác: `PORT`, `MEDIA_BASE_URL`, `MEDIA_STORAGE_DIR`.
- **Ảnh tải lên** ghi xuống đĩa ở `MEDIA_STORAGE_DIR/upload/` (mặc định `backend/storage/media/upload/`, không đưa vào git). Chạy tốt trên VPS/container có ổ đĩa gắn kèm; muốn dùng S3/R2 thì thay phần ghi file trong `MediaService` — `storage_key` không chứa tên miền nên dữ liệu giữ nguyên.
- Trước khi lên production: thêm **rate limit** cho `/api/auth/login` và `/api/auth/register`.

---

## Gặp lỗi?

**`Access denied for user 'root'@'localhost'`** — sai mật khẩu trong `.env.local`. Kiểm tra: `mysql -u root -p -e "SELECT 1"`

**`Communications link failure` / `ECONNREFUSED 127.0.0.1:3306`** — MySQL chưa chạy. Trên Windows: `net start MySQL80` (tên dịch vụ có thể khác).

**`Port 8080 was already in use`** — còn một backend cũ đang chạy. Tìm PID rồi dừng:
```bash
netstat -ano | findstr :8080 && taskkill /PID <pid> /F    # Windows
lsof -i :8080 && kill <pid>                                  # macOS, Linux
```

**Mọi POST đều trả `403` "Thieu hoac sai CSRF token"** — client không gửi header `X-XSRF-TOKEN`. Frontend tự làm việc này; nếu gọi API bằng công cụ khác, gọi một `GET` trước để nhận cookie `XSRF-TOKEN` rồi gửi lại giá trị đó qua header.

**Frontend báo lỗi mạng ở mọi trang** — backend chưa chạy ở cổng 8080 (hoặc đặt `BACKEND_URL` khi chạy `npm run dev` nếu backend ở cổng khác).

**Vào `/admin` thì bị đưa về trang học** — tài khoản chưa có quyền: `cd scripts && npm run role -- <tên-đăng-nhập> admin`, rồi tải lại trang.

**Quên mật khẩu `admin`** — `cd scripts && npm run seed:admin` đặt lại về `123456`, không đụng dữ liệu học tập.

---

## Cấu trúc thư mục

```
backend/           Spring Boot — xem "Kiến trúc backend" ở trên
  src/main/resources/application.yaml
  src/test/        ModularityTests + unit test (chấm bài, scrypt, đọc ảnh, PRNG có hạt giống)
frontend/          React + Vite
  src/pages/       các trang; src/layouts/ khung + chặn quyền; src/components/ giao diện
  public/media/img/  37 ảnh SVG có sẵn
db/
  schema/          7 file SQL dựng cấu trúc, chạy theo thứ tự số
  seed/            01 tra cứu · 02 khoá A1 · 03 khoá A2 và B1
  archive-full/    bản schema đầy đủ 44 bảng (gems, giải đấu, nhiệm vụ…) để mở rộng sau
docs/
  FLOWS.md         luồng nghiệp vụ từ đăng ký tới lúc XP được cộng
  DATABASE.md      sơ đồ quan hệ, lý do thiết kế, truy vấn từng màn hình
  API.md           endpoint học viên + quản trị, mã lỗi, kiến trúc module
  UI.md            hệ màu, các trang, 4 dạng bài tập
scripts/           dựng database, seed, cấp quyền, smoke test (Node.js + mysql2, có package.json riêng)
```

Chưa quen dự án thì bắt đầu từ [`docs/FLOWS.md`](docs/FLOWS.md) — nó nối ba tài liệu kia thành các luồng có đầu có cuối.
