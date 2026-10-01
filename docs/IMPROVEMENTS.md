# Hướng cải thiện

Tài liệu này ghi lại những điểm dự án **còn thiếu hoặc nên làm tốt hơn**, rút ra từ việc rà cấu hình, bộ test và mã nguồn backend/frontend (tháng 9/2026).

Phần nghiệp vụ cốt lõi đã chắc — chấm bài ở server, chống cộng XP hai lần, phân quyền hai tầng, kiểm tra ảnh tải lên (xem [`FLOWS.md`](FLOWS.md)). Khoảng trống chủ yếu nằm ở **kiểm thử, triển khai và vận hành**.

## Tổng quan

| # | Hạng mục | Mức ưu tiên | Công sức |
|---|---|---|---|
| 1 | [Integration test cho nghiệp vụ lõi](#1-integration-test-cho-nghiệp-vụ-lõi) — **đã làm** | Cao | Vừa |
| 2 | [Giới hạn số lần đăng nhập](#2-giới-hạn-số-lần-đăng-nhập) | Cao | Nhỏ |
| 3 | [Tài khoản quản trị mặc định](#3-tài-khoản-quản-trị-mặc-định) — **đã làm** | Cao | Nhỏ |
| 4 | [CI](#4-ci) — **đã làm** | Cao | Nhỏ |
| 5 | [Docker Compose](#5-docker-compose) — **đã làm** | Trung bình | Nhỏ |
| 6 | [Migration bằng Flyway](#6-migration-bằng-flyway) — **đã làm** | Trung bình | Vừa |
| 7 | [Dọn dữ liệu bằng `@Scheduled`](#7-dọn-dữ-liệu-bằng-scheduled) | Trung bình | Nhỏ |
| 8 | [Lưu trữ ảnh](#8-lưu-trữ-ảnh) | Trung bình | Vừa |
| 9 | [Tài liệu API tự sinh](#9-tài-liệu-api-tự-sinh) | Trung bình | Nhỏ |
| 10 | [Frontend](#10-frontend) | Trung bình | Vừa |
| 11 | [Thông báo lỗi không dấu](#11-thông-báo-lỗi-không-dấu) | Thấp | Nhỏ |
| 12 | [Tính năng mới](#12-tính-năng-mới) | Tuỳ chọn | Lớn |

**Thứ tự đề xuất:** 1 → 4 → 5 → 6 → 2. Năm việc này đưa dự án từ "chạy được trên máy mình" lên "sẵn sàng production".

---

## Ưu tiên cao

### 1. Integration test cho nghiệp vụ lõi

> **Đã làm.** 11 integration test trong `backend/src/test/java/com/example/backend/learning/service/`
> (`CompletionServiceIntegrationTest`, `HeartServiceIntegrationTest`, `SessionGuardIntegrationTest`),
> chạy trên MySQL 8 trong Docker dựng bằng chính các migration Flyway trong `db/migration`, với đồng hồ chỉnh được
> (`support/MutableClock`). Đã kiểm chứng test đồng thời thật sự bắt lỗi: bỏ kiểm tra `state`
> trong `CompletionService` thì cả 8 request đều cộng XP và test đỏ. Phần dưới giữ lại để tham khảo.

**Hiện trạng.** `backend/src/test` có 5 file:

| Test | Kiểm tra |
|---|---|
| `ModularityTests` | ranh giới module Spring Modulith |
| `AnswerGraderTest` | logic chấm bài |
| `ScryptPasswordEncoderTest` | băm mật khẩu |
| `ImageInspectorTest` | nhận diện định dạng ảnh |
| `SeededRandomTest` | trộn câu hỏi theo hạt giống |

Phần quan trọng nhất — `CompletionService`, `HeartService`, `AnswerService` (cộng XP, streak, trừ/hồi tim, khoá hàng `FOR UPDATE`) — **không có test Java nào**. Chúng chỉ được kiểm bằng smoke test Node.js trong `scripts/`, vốn cần bật backend và MySQL bằng tay.

**Đề xuất.** Thêm integration test với **Testcontainers + MySQL**, chạy được bằng `./mvnw test`:

- Hai request `/complete` song song cho cùng một phiên → XP chỉ cộng **một lần**
- Streak: học hôm qua → +1; cách hai ngày → về 1; tính theo múi giờ người học
- Hồi tim giữ phần dư thời gian (chờ 29 phút không mất tiến độ)
- Trả lời câu ngoài phạm vi phiên → bị từ chối
- Bài luyện tập không trừ tim, hoàn thành được +1 tim

Test song song đầu tiên là thứ đáng đưa vào CV nhất: nó chứng minh hiểu biết về transaction và khoá.

### 2. Giới hạn số lần đăng nhập

**Hiện trạng.** `AuthService` không có cơ chế chặn khi sai mật khẩu nhiều lần → có thể dò mật khẩu không giới hạn.

**Đề xuất.** Giới hạn theo **IP** và theo **tài khoản** (ví dụ 5 lần sai / 15 phút), trả `429 TOO_MANY_REQUESTS`. Có thể dùng Bucket4j, hoặc một bảng đếm đơn giản trong MySQL.

### 3. Tài khoản quản trị mặc định

> **Đã làm.** Backend tự tạo/đồng bộ tài khoản quản trị lúc khởi động từ `ADMIN_USERNAME`,
> `ADMIN_EMAIL`, `ADMIN_PASSWORD` (`AdminBootstrap` + `AdminAccountService`, module identity).
> Không đặt `ADMIN_PASSWORD` thì không tạo gì; mật khẩu dưới 8 ký tự bị từ chối.
> `npm run seed:admin` (admin/123456) vẫn còn cho máy phát triển và tự từ chối chạy khi `NODE_ENV=production`.

**Hiện trạng.** `npm run db:setup` tạo sẵn `admin` / `123456`. Tiện khi phát triển, nhưng quên đổi khi đưa lên server thật là ai cũng vào được khu quản trị.

**Đề xuất.** Đọc mật khẩu admin từ biến môi trường (không có thì không tạo), hoặc bắt đổi mật khẩu ở lần đăng nhập đầu.

### 4. CI

> **Đã làm.** `.github/workflows/ci.yml` — hai job song song: backend (`./mvnw test`) và
> frontend (typecheck, lint, build).

**Hiện trạng.** Chưa có `.github/workflows`.

**Đề xuất.** Một workflow GitHub Actions chạy mỗi lần push/PR:

```yaml
jobs:
  backend:  # ./mvnw test (gồm ModularityTests + Testcontainers ở mục 1)
  frontend: # npm ci && npm run typecheck && npm run lint && npm run build
```

Nhỏ, nhanh, và nhà tuyển dụng nhìn thấy ngay trên trang repo.

---

## Ưu tiên trung bình

### 5. Docker Compose

> **Đã làm.** `docker-compose.yml` + `backend/Dockerfile` + `frontend/Dockerfile`
> (Nginx, cấu hình ở `frontend/nginx.conf.template`). Hướng dẫn ở README, mục "Chạy nhanh bằng Docker".

**Hiện trạng.** Muốn chạy thử phải tự cài MySQL, chạy `scripts/db-setup`, bật backend, bật frontend — bốn bước riêng.

**Đề xuất.** `docker-compose.yml` gồm `mysql`, `backend`, `frontend` (nginx phục vụ bản build và proxy `/api`). Người khác chạy thử bằng một lệnh `docker compose up`.

### 6. Migration bằng Flyway

> **Đã làm.** SQL chuyển vào `db/migration/` (`V1__init.sql` … `V10__seed_more_courses.sql`), Maven đóng gói vào
> jar, backend chạy Flyway lúc khởi động. Database có sẵn từ trước được *baseline* ở phiên bản 10 (đã thử trên
> volume Docker đang dùng). Docker, Testcontainers và máy phát triển giờ đều dựng schema bằng cùng một đường.
> `FlywayMigrationIntegrationTest` kiểm đủ 10 migration, số bảng/view/thủ tục và dữ liệu mẫu.

**Hiện trạng (trước đây).** Schema là các file `db/schema/00_init.sql` … `06_ops.sql` chạy bằng tay. Khi đổi schema, không có cách biết một database đang ở phiên bản nào.

**Đề xuất.** Chuyển sang **Flyway** (`V1__init.sql`, `V2__...`). Hibernate vẫn giữ `ddl-auto: none`; Flyway chạy khi ứng dụng khởi động và ghi lịch sử vào bảng `flyway_schema_history`. Testcontainers ở mục 1 cũng dùng luôn các migration này.

### 7. Dọn dữ liệu bằng `@Scheduled`

**Hiện trạng.** Việc xoá phiên đăng nhập hết hạn và đóng phiên học bị bỏ quên nằm trong `sp_nightly_cleanup` / `ev_nightly_cleanup` (`db/migration/V7__ops.sql`) — chỉ chạy khi MySQL bật `event_scheduler`, mà mặc định thường tắt.

**Đề xuất.** Viết lại thành một `@Scheduled` job trong Spring, để việc dọn dẹp đi cùng ứng dụng thay vì phụ thuộc cấu hình database.

### 8. Lưu trữ ảnh

**Hiện trạng.** Ảnh tải lên ghi thẳng xuống đĩa (`storage/media/upload/`). Chạy tốt trên một VPS, nhưng không chạy được trên serverless hay khi có nhiều bản backend.

**Đề xuất.** Tách một interface `MediaStorage` với hai bản cài đặt: đĩa cục bộ (hiện tại) và S3/MinIO, chọn bằng cấu hình.

### 9. Tài liệu API tự sinh

**Hiện trạng.** [`API.md`](API.md) viết tay, dễ lệch với code khi thêm/sửa endpoint.

**Đề xuất.** Thêm `springdoc-openapi` để có Swagger UI tại `/swagger-ui`. `API.md` giữ vai trò giải thích luồng và mã lỗi.

### 10. Frontend

| Vấn đề | Vị trí | Đề xuất |
|---|---|---|
| Không có test nào | `frontend/` | Vitest + React Testing Library, bắt đầu từ `WordBank`, `MatchingPairs` |
| 14 `useState` trong một component | `components/lesson/LessonRunner.tsx` | Chuyển sang `useReducer` — dễ đọc, dễ test |
| Đăng ký gửi cứng `courseId: 1` | `components/AuthForm.tsx` | Cho chọn khoá học, hoặc bỏ tham số |
| Học viên tải cả code khu quản trị | `App.tsx` | `lazy()` cho các route `/admin` |

---

## Ưu tiên thấp

### 11. Thông báo lỗi không dấu

Khoảng 48 thông báo ở backend viết tiếng Việt không dấu, ví dụ `"Mat khau tu 8 den 128 ky tu"` trong `RegisterRequest`. Chúng hiện thẳng lên giao diện, trong khi phần còn lại của UI đều có dấu. Sửa lại cho đồng bộ, hoặc gom vào `messages.properties`.

---

## 12. Tính năng mới

| Tính năng | Ghi chú |
|---|---|
| Quên mật khẩu, xác thực email | Bắt buộc nếu có người dùng thật |
| Bài nghe | Trường `audioUrl` đã có trong dữ liệu nhưng chưa dùng; có thể dùng Web Speech API |
| Ôn tập ngắt quãng (SRS) | Luyện tập hiện bốc ngẫu nhiên; SRS ưu tiên câu hay sai |
| Bảng xếp hạng tuần, thành tích | Thêm động lực; luyện query tổng hợp và index |
| Biểu đồ thống kê | XP theo ngày, dựng từ `/api/me/history` sẵn có |
