# Học Tiếng Anh

Web học tiếng Anh theo mô hình Duolingo: cây bài học zigzag, tim, XP, chuỗi ngày học, 4 dạng bài tập tương tác.

**Next.js 16** (App Router) · **React 19** · **TypeScript** · **Tailwind 4** · **MySQL 8**

---

## Yêu cầu

| Phần mềm | Phiên bản | Ghi chú |
|---|---|---|
| Node.js | 20 trở lên | dự án đang chạy trên 22.20 |
| MySQL | 8.0 trở lên | cần 8.0 vì dùng CHECK constraint, JSON, window function |

Kiểm tra nhanh:

```bash
node -v
mysql --version
```

---

## Chạy lần đầu (4 bước)

### 1. Cài thư viện

```bash
npm install
```

### 2. Khai báo kết nối MySQL

Sao chép file mẫu rồi điền mật khẩu MySQL của bạn:

```bash
cp .env.example .env.local
```

```ini
# .env.local
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=          # <- điền mật khẩu MySQL của bạn
DB_NAME=hoctienganh
DB_POOL_SIZE=10

SESSION_TTL_DAYS=30
NEXT_PUBLIC_MEDIA_BASE_URL=/media
```

`.env.local` đã nằm trong `.gitignore`, không bị đẩy lên git.

### 3. Dựng database

```bash
npm run db:setup
```

Lệnh này chạy lần lượt 7 file trong `db/schema/` rồi 3 file trong `db/seed/`, tạo ra:

```
21 bảng, 3 view, 5 thủ tục, 220 câu hỏi mẫu
```

Kèm sẵn **3 khoá học**, tổng **6 chặng · 17 phần · 57 bài · 220 câu hỏi**, đủ cả 4 dạng bài tập:

| Khoá | Nội dung | Quy mô |
|---|---|---|
| Tiếng Anh cho người Việt | Chào hỏi, gia đình, số đếm, màu sắc, đồ ăn | 7 phần · 27 bài · 100 câu |
| Tiếng Anh A2 — Giao tiếp hằng ngày | Thói quen, giờ giấc, nhà hàng, mua sắm, thời tiết | 5 phần · 15 bài · 60 câu |
| Tiếng Anh B1 — Công việc & Du lịch | Văn phòng, email, họp, sân bay, khách sạn | 5 phần · 15 bài · 60 câu |

Lệnh này cũng tạo sẵn **tài khoản quản trị**:

| | |
|---|---|
| Tên đăng nhập | `admin` |
| Mật khẩu | `123456` |

> Script tự đọc `.env.local`, không cần `mysql` trong PATH. Chạy lại được nhiều lần: thứ gì đã có thì bỏ qua.

### 4. Khởi động

```bash
npm run dev
```

Mở **http://localhost:3000** rồi đăng nhập bằng `admin` / `123456` — tài khoản này vừa học được vừa soạn được nội dung.

Muốn thử góc nhìn của học viên thường thì bấm **Đăng ký**, hoặc mở một terminal khác **trong khi server đang chạy**:

```bash
npm run seed:demo      # tạo tài khoản học viên: demo / demo12345
```

---

## Soạn nội dung (tuỳ chọn)

Đăng nhập bằng `admin` / `123456`, mục **Soạn bài** sẽ hiện trong thanh điều hướng bên trái (chỉ trên màn hình lớn), dẫn tới **http://localhost:3000/admin**.

Ở đó bạn tạo được khoá học mới, thêm chặng → phần → bài, soạn câu hỏi cả 4 dạng rồi gắn vào bài. Chi tiết ở mục 7 của [`docs/API.md`](docs/API.md).

Muốn cấp quyền cho một tài khoản khác:

```bash
npm run role                   # xem ai đang có quyền
npm run role -- demo admin     # cấp quyền cho tài khoản "demo"
npm run role -- demo learner   # thu hồi
```

Đăng xuất rồi đăng nhập lại thì giao diện mới nhận quyền mới.

> Không có endpoint "tự phong admin" — cấp quyền buộc phải qua database, để người biết đường dẫn `/admin` không tự chiếm được quyền.

**Mật khẩu `123456` chỉ dành cho máy của bạn.** Nó ngắn hơn mức tối thiểu 8 ký tự mà form đăng ký bắt buộc, nên phải ghi thẳng vào database chứ không qua được API. Trước khi đưa lên máy chủ thật, đổi mật khẩu này và xem mục "Chạy bản production" bên dưới.

---

## Các lệnh

| Lệnh | Tác dụng |
|---|---|
| `npm run dev` | Chạy server phát triển (Turbopack), có hot reload |
| `npm run build` | Build bản production |
| `npm start` | Chạy bản đã build (phải `build` trước) |
| `npm run db:setup` | Dựng database + tài khoản admin, bỏ qua thứ đã tồn tại |
| `npm run db:reset` | **XOÁ** database rồi dựng lại từ đầu — mất hết dữ liệu người dùng |
| `npm run seed:admin` | Tạo lại tài khoản `admin` / `123456`, hoặc đặt lại mật khẩu của nó |
| `npm run seed:demo` | Tạo tài khoản học viên demo (cần server đang chạy) |
| `npm run role` | Xem hoặc đổi quyền tài khoản: `npm run role -- demo admin` |
| `npm run smoke` | Test 66 điểm trên API học viên (cần server đang chạy) |
| `npm run smoke:admin` | Test 56 điểm trên API quản trị (cần server đang chạy) |
| `npm run smoke:upload` | Test 37 điểm trên chức năng tải ảnh (cần server đang chạy) |
| `npm run check:content` | Kiểm tra tính toàn vẹn nội dung học (chỉ cần database) |
| `npm run typecheck` | Kiểm tra kiểu TypeScript |
| `npm run lint` | ESLint |

Kiểm tra sức khoẻ hệ thống bất cứ lúc nào:

```bash
curl http://localhost:3000/api/health
# {"status":"healthy","database":"up","latencyMs":1}
```

---

## Chạy bản production

```bash
npm run build
npm start          # http://localhost:3000
```

Trước khi đưa lên máy chủ thật, xem mục "Việc còn lại" ở cuối `docs/API.md` — đặc biệt là **rate limit cho `/api/auth/login` và `/api/auth/register`**.

Nếu deploy serverless (Vercel), giảm `DB_POOL_SIZE` xuống 5 hoặc dùng proxy kết nối, nếu không số kết nối MySQL sẽ bị bung.

**Ảnh tải lên được ghi thẳng xuống `public/media/upload/` trên đĩa máy chủ.** Cách này chạy tốt trên VPS hay container có ổ đĩa gắn kèm, nhưng **không dùng được trên nền serverless** — hệ thống file ở đó chỉ đọc và biến mất sau mỗi lần khởi động. Muốn deploy serverless thì phải chuyển sang S3/R2 trước; chỉ cần thay phần ghi file trong `src/lib/adminMedia.ts`, vì `storage_key` không chứa tên miền nên dữ liệu giữ nguyên.

---

## Gặp lỗi?

**`Access denied for user 'root'@'localhost'`**
Sai mật khẩu trong `.env.local`. Kiểm tra bằng: `mysql -u root -p -e "SELECT 1"`

**`ECONNREFUSED 127.0.0.1:3306`**
MySQL chưa chạy. Trên Windows: `net start MySQL80` (tên dịch vụ có thể khác).

**`Port 3000 is in use` / `Another next dev server is already running`**
Còn một server cũ đang chạy. Xem PID trong thông báo rồi dừng:
```bash
taskkill /PID <pid> /F        # Windows
kill -9 <pid>                 # macOS, Linux
```

**Trang trắng hoặc lỗi lạ sau khi sửa file**
Xoá cache build rồi chạy lại:
```bash
rm -rf .next && npm run dev
```

**Vào `/admin` thì bị đá về trang học**
Tài khoản chưa có quyền. Chạy `npm run role -- <tên-đăng-nhập> admin` rồi **đăng xuất và đăng nhập lại** — quyền được đọc lúc tạo phiên.

**Quên mất mật khẩu `admin`**
`npm run seed:admin` đặt lại về `123456`, không đụng tới dữ liệu học tập.

**Chữ tiếng Việt bị hỏng thành `B?n H?c Th?`**
Không phải lỗi ứng dụng — thường do gõ lệnh `curl` có tiếng Việt trong Git Bash trên Windows. Nhập liệu qua trình duyệt luôn đúng.

---

## Cấu trúc thư mục

```
db/
  schema/          7 file SQL dựng cấu trúc, chạy theo thứ tự số
  seed/            01 tra cứu · 02 khoá A1 · 03 khoá A2 và B1
  archive-full/    bản schema đầy đủ 44 bảng (gems, giải đấu, nhiệm vụ…) để mở rộng sau
docs/
  FLOWS.md         luồng nghiệp vụ từ đăng ký tới lúc XP được cộng
  DATABASE.md      sơ đồ quan hệ, lý do thiết kế, truy vấn từng màn hình
  API.md           endpoint học viên + quản trị, mã lỗi, luồng chấm bài
  UI.md            hệ màu, các trang, 4 dạng bài tập
scripts/
  db-setup.mjs     dựng database
  seed-demo-user.mjs
  seed-admin.mjs   tài khoản admin/123456 (ghi thẳng MySQL, xem chú thích đầu file)
  set-role.mjs     cấp/thu hồi quyền soạn nội dung
  smoke-api.mjs    test end-to-end 66 điểm (luồng học viên)
  smoke-admin.mjs  test end-to-end 56 điểm (luồng quản trị)
  smoke-upload.mjs test end-to-end 37 điểm (tải ảnh lên)
  check-content.mjs kiểm tra toàn vẹn nội dung học
src/
  app/api/         20 route handler cho học viên
  app/api/admin/   10 route handler soạn nội dung (chặn bằng requireEditor)
  app/(auth)/      đăng nhập, đăng ký
  app/(app)/       học, khoá học, hồ sơ — có thanh điều hướng
  app/lesson/      màn làm bài, toàn màn hình
  app/admin/       khu soạn nội dung, layout tự chặn quyền
  components/      giao diện học viên + components/admin/
  lib/             db, auth, chấm bài, tim, streak, soạn nội dung
public/media/img/  37 ảnh SVG có sẵn: trái cây, đồ ăn, số, màu, thời tiết,
                   phương tiện, địa điểm, văn phòng
public/media/upload/  ảnh người soạn tải lên (không đưa vào git)
```

Đọc thêm: [`docs/FLOWS.md`](docs/FLOWS.md) · [`docs/DATABASE.md`](docs/DATABASE.md) · [`docs/API.md`](docs/API.md) · [`docs/UI.md`](docs/UI.md)

Chưa quen dự án thì bắt đầu từ [`docs/FLOWS.md`](docs/FLOWS.md) — nó nối ba tài liệu kia thành các luồng có đầu có cuối.
