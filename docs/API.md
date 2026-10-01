# API — Web học tiếng Anh

Spring Boot 4 (Spring Modulith, Spring Security, Spring Data JPA, MapStruct) + MySQL 8, mã nguồn ở `backend/`. Toàn bộ endpoint được kiểm thử end-to-end bằng 3 bộ smoke test: `npm run smoke:all` → **68 + 56 + 37 = 161 pass / 0 fail**.

Mọi lệnh `npm run db:*`, `seed:*`, `role`, `smoke*`, `check:content` trong tài liệu này chạy trong thư mục `scripts/`.

## Chạy dự án

```bash
cd backend
./mvnw spring-boot:run   # http://localhost:8080 — tự đọc ../.env.local
./mvnw test              # kiểm tra ranh giới module + unit test, không cần database

# khi backend đang chạy
cd ../scripts
npm run smoke:all
```

## Quy ước chung

- Mọi request/response dùng JSON. Xác thực bằng cookie `ht_session` (httpOnly, sameSite=lax); database chỉ lưu SHA-256 của token.
- **CSRF**: mọi request `POST`/`PUT`/`PATCH`/`DELETE` phải gửi header `X-XSRF-TOKEN` bằng giá trị cookie `XSRF-TOKEN` (backend phát cookie này ở mọi response). Thiếu hoặc sai → `403 FORBIDDEN`. Frontend làm việc này trong `frontend/src/lib/client/api.ts`; các script trong `scripts/` dùng `scripts/lib/api-client.mjs`.
- Lỗi luôn có dạng:

```json
{ "error": { "code": "NO_HEARTS", "message": "Ban da het tim...", "details": null } }
```

| Mã lỗi | HTTP | Ý nghĩa |
|---|---|---|
| `UNAUTHORIZED` | 401 | Chưa đăng nhập |
| `FORBIDDEN` | 403 | Không có quyền |
| `NO_HEARTS` | 403 | Hết tim — client mở màn hình gợi ý luyện tập |
| `LESSON_LOCKED` | 403 | Chưa hoàn thành bài trước đó |
| `NOT_FOUND` | 404 | Không tồn tại |
| `CONFLICT` | 409 | Trùng email/username |
| `SESSION_NOT_ACTIVE` | 409 | Phiên đã xong/bỏ dở |
| `SESSION_INCOMPLETE` | 400 | Chưa trả lời đúng đủ số câu |
| `VALIDATION_ERROR` | 422 | Sai định dạng, kèm `details.issues[]` |

---

## 1. Xác thực

### `POST /api/auth/register`
```json
{ "email": "a@b.com", "password": "it-nhat-8-ky-tu", "username": "hocvien01",
  "displayName": "Nguyen Van A", "timezone": "Asia/Ho_Chi_Minh", "courseId": 1 }
```
Tạo `users` + `user_stats` + `user_settings` trong một transaction rồi đăng nhập luôn. → `201`

### `POST /api/auth/login`
```json
{ "identifier": "a@b.com hoac hocvien01", "password": "..." }
```

### `POST /api/auth/logout`
Xoá hàng trong `auth_sessions` chứ không chỉ xoá cookie.

### `GET /api/auth/me`
Trả `{ "user": null }` với HTTP 200 khi chưa đăng nhập, để client khỏi phải bắt lỗi.

---

## 2. Khoá học & learning path

### `GET /api/courses`
Danh sách khoá học đã xuất bản, kèm tình trạng ghi danh nếu đã đăng nhập (`enrolled`, `xpInCourse`, `lessonsCompleted`, `totalLessons`, `isCurrent`) — màn chọn khoá học chỉ cần một request. Không cần đăng nhập.

### `GET /api/lessons/:lessonId`
Tên bài và tên phần cho màn làm bài: `{ "lesson": { "id", "courseId", "title", "unitTitle", "lessonType" } }`. **404** nếu bài hoặc khoá chưa xuất bản.

### `POST /api/courses/:courseId/enroll`
`{ "setAsCurrent": true }` — idempotent.

### `GET /api/courses/:courseId/path`
Dữ liệu dựng cả màn hình `/learn` trong **một** request:

```json
{
  "course": { "id": 1, "title": "...", "flag": "🇬🇧", "contentVersion": 1 },
  "currentLessonId": 2,
  "sections": [{
    "sectionId": 1, "title": "Chang 1: Nhap mon", "colorHex": "#58CC02",
    "units": [{
      "unitId": 1, "title": "Chao hoi", "colorHex": "#58CC02",
      "lessonCount": 3, "lessonsCompleted": 1, "isCompleted": false,
      "lessons": [
        { "lessonId": 1, "title": "Xin chao", "status": "completed", "bestAccuracy": 80, "timesCompleted": 1 },
        { "lessonId": 2, "title": "Toi la ai", "status": "active",    "bestAccuracy": 0, "timesCompleted": 0 },
        { "lessonId": 3, "title": "Kiem tra unit", "status": "locked", "bestAccuracy": 0, "timesCompleted": 0 }
      ]
    }]
  }]
}
```

`status` được **suy ra** chứ không lưu trong DB (xem `docs/DATABASE.md` mục 2.4). Đúng một node mang `active` — dùng nó cho hiệu ứng nảy và cho nút "TIẾP TỤC".

### `GET /api/units/:unitId`
Chi tiết unit + danh sách bài, dùng cho popup khi bấm header unit.

---

## 3. Làm bài

### `POST /api/lessons/:lessonId/start`
```json
{ "idempotencyKey": "<uuid do client sinh>" }
```

Ba lớp kiểm tra ở server trước khi mở phiên: bài đã xuất bản → node đã mở khoá → còn tim.

Gửi lại **cùng** `idempotencyKey` (mạng chập chờn, bấm hai lần) trả về đúng phiên cũ với `resumed: true`. Nếu đang có phiên dở của chính bài đó thì cũng trả về phiên đó thay vì tạo phiên chồng lên.

```json
{
  "session": { "id": 12, "mode": "lesson", "state": "active", "totalExercises": 5, "correctCount": 0 },
  "hearts": { "hearts": 5, "maxHearts": 5, "secondsToNextHeart": null, "nextHeartAt": null },
  "answeredExerciseIds": [],
  "resumed": false,
  "exercises": [ /* xem mục 4 */ ]
}
```

### `POST /api/practice/start`
```json
{ "idempotencyKey": "<uuid>", "exerciseCount": 5 }
```

Bài luyện tập để **hồi tim**. Khác bài học thường ở ba điểm: không cần còn tim mới vào được, sai không bị trừ tim, hoàn thành được +1 tim và +5 XP.

Câu hỏi bốc từ những bài đã hoàn thành. Schema không lưu danh sách này — nó được tái tạo bằng phép xáo trộn có hạt giống là `session.id`, nên tải lại trang giữa bài vẫn ra đúng danh sách cũ.

### `GET /api/sessions/:sessionId` / `GET /api/sessions/active`
Khôi phục bài đang dở. `answeredExerciseIds` cho client biết nhảy tới câu nào.

### `POST /api/sessions/:sessionId/abandon`
Người dùng bấm dấu X thoát bài.

---

## 4. Dữ liệu câu hỏi gửi xuống client

> **Payload KHÔNG chứa `is_correct`, `correct_answer`, `pair_key`, hay `role`.** Smoke test có 4 assert riêng cho việc này. Đáp án chỉ được tiết lộ trong phản hồi của `/answer`, và chỉ khi trả lời sai.

Chi tiết dễ bỏ sót: với **xếp từ**, chính cột `role` là đáp án — thẻ nào `role='token'` thì nằm trong câu đúng. Vì vậy token và distractor được gộp chung thành `chips` rồi xáo trộn. Tương tự, **nối cặp** bỏ `pair_key` và tách hai cột, mỗi cột xáo riêng.

```jsonc
// Xếp từ thành câu
{ "id": 1, "type": "word_bank", "instruction": "Viet lai bang tieng Anh",
  "promptText": "Toi la hoc sinh",
  "chips": [ { "id": 12, "label": "teacher" }, { "id": 8, "label": "am" }, ... ] }

// Nối cặp từ
{ "id": 2, "type": "matching_pairs",
  "left":  [ { "id": 15, "label": "grape", "audioUrl": null }, ... ],
  "right": [ { "id": 21, "label": "qua tao" }, ... ] }

// Chọn ảnh đúng
{ "id": 3, "type": "picture_selection", "promptText": "qua tao",
  "choices": [ { "id": 30, "label": "apple", "imageUrl": "/media/img/vocab/apple.webp" }, ... ] }

// Điền từ vào chỗ trống
{ "id": 4, "type": "fill_blank", "promptText": "She ___ my sister.", "blankIndex": 1,
  "choices": [ { "id": 40, "label": "am" }, { "id": 41, "label": "is" }, ... ] }
```

Thứ tự xáo trộn ổn định theo cặp `(sessionId, exerciseId)`: tải lại trang giữa bài thì các thẻ không nhảy loạn vị trí.

---

## 5. Chấm bài

### `POST /api/sessions/:sessionId/answer`

Client chỉ gửi **id** của các lựa chọn nó đã bấm:

| Dạng bài | Body `answer` |
|---|---|
| Chọn ảnh, Điền từ | `{ "optionIds": [41] }` |
| Xếp từ | `{ "optionIds": [5, 8, 3, 9] }` — theo đúng thứ tự user xếp |
| Nối cặp | `{ "pairs": [[15, 21], [16, 22], [17, 23], [18, 24]] }` |

```json
{ "exerciseId": 4, "answer": { "optionIds": [41] }, "timeMs": 2500 }
```

Phản hồi:

```json
{
  "correct": false,
  "expected": "is",                                    // null khi trả lời đúng
  "explanation": "\"She\" la ngoi thu ba so it...",    // null khi trả lời đúng
  "combo": 0,
  "progress": { "correct": 3, "total": 5 },
  "hearts": { "hearts": 4, "maxHearts": 5, "secondsToNextHeart": 1800, "nextHeartAt": "..." },
  "sessionState": "active",
  "finished": false
}
```

Ba lớp bảo vệ:
- Câu hỏi phải thuộc bài của phiên (bài luyện tập: phải thuộc bài user **đã** hoàn thành). Không có bước này thì user gửi lên `exerciseId` của câu dễ nhất khoá học và trả lời đúng đủ số lần để qua bất kỳ bài nào.
- Tiến độ đếm bằng `COUNT(DISTINCT exercise_id)`, nên trả lời đi trả lời lại một câu không giúp kết thúc bài sớm.
- Hết tim giữa chừng → `sessionState: "failed"`, phiên không thể hoàn thành để lấy XP.

### `POST /api/sessions/:sessionId/complete`

Không có body. Server tự xác minh đã trả lời đúng đủ số câu, tự tính thời lượng, tự tính "hôm nay" theo `users.timezone` rồi gọi `sp_complete_lesson` (một transaction chạm 5 bảng).

```json
{
  "xpEarned": 15, "streak": 7, "streakIncreased": true, "newRecordStreak": false,
  "level": 2, "levelUp": true, "totalXp": 130,
  "unitCompleted": false, "accuracy": 100, "perfect": true, "maxCombo": 5,
  "hearts": { "hearts": 5, "maxHearts": 5, "secondsToNextHeart": null, "nextHeartAt": null }
}
```

Gọi lần thứ hai → `SESSION_NOT_ACTIVE`, XP không bị cộng thêm.

---

## 6. Người dùng

### `GET /api/me/stats`
Endpoint được gọi nhiều nhất — mọi thứ sticky header cần:

```json
{
  "user":   { "username": "hocvien01", "displayName": "...", "timezone": "Asia/Ho_Chi_Minh" },
  "course": { "id": 1, "title": "...", "flag": "🇬🇧" },
  "hearts": { "hearts": 4, "maxHearts": 5, "secondsToNextHeart": 1247, "nextHeartAt": "..." },
  "xp":     { "total": 130, "level": 2, "today": 25, "dailyGoal": 30, "goalMet": false },
  "streak": { "current": 7, "longest": 9, "lastActivityDate": "2026-09-05", "activeToday": true }
}
```

`secondsToNextHeart` dùng cho đồng hồ đếm ngược; `activeToday` quyết định ngọn lửa sáng hay xám.

### `PATCH /api/me`
`displayName`, `avatarUrl`, `timezone`, `currentCourseId` — gửi phần nào cập nhật phần đó; gửi `null` là xoá giá trị, không gửi là giữ nguyên. Đổi `currentCourseId` thì ghi danh luôn (404 nếu khoá chưa xuất bản).

### `PATCH /api/me/goal`
`{ "dailyXpGoal": 10..200 }` — mục tiêu XP mỗi ngày.

Tách khỏi `PATCH /api/me` vì hai thứ thuộc hai module khác nhau: hồ sơ thuộc module định danh, còn mục tiêu ngày nằm ở `user_stats` của module học tập. Module định danh không được phụ thuộc module học tập (xem mục 8).

### `GET /api/me/summary`
Số liệu tổng hợp cho trang Hồ sơ: `{ "totals": { "totalLessons", "totalExercises", "totalCorrect", "totalTimeSeconds", "perfectLessons", "longestStreak" } }`.

### `GET` / `PATCH /api/me/settings`
`soundEffects`, `hapticFeedback`, `animations`, `theme`, `reminderEnabled`, `reminderTime`.

### `GET /api/me/history?limit=20`
Lịch sử học gần đây.

### `GET /api/health`
`{ "status": "healthy", "database": "up", "latencyMs": 1 }`

---

## 7. API quản trị nội dung

Mọi endpoint dưới `/api/admin/` bị Spring Security chặn tập trung (`hasAnyRole("EDITOR", "ADMIN")` trong `SecurityConfig`): **401** nếu chưa đăng nhập, **403** nếu đăng nhập rồi nhưng `users.role` là `learner`. Vai trò được đọc lại từ database ở mỗi request, nên cấp/thu hồi quyền có hiệu lực ngay.

### Phân quyền

`users.role` có ba giá trị:

| Vai trò | Học bài | Soạn nội dung |
|---|---|---|
| `learner` (mặc định) | có | không |
| `editor` | có | có |
| `admin` | có | có |

Hiện `editor` và `admin` có cùng quyền. Tách sẵn hai bậc để sau này thêm những việc chỉ admin được làm (quản lý người dùng, xoá khoá học) mà không phải đổi schema.

Tài khoản quản trị đầu tiên do backend tạo từ biến môi trường `ADMIN_USERNAME` / `ADMIN_PASSWORD` (hoặc `npm run seed:admin` tạo `admin` / `123456` trên máy phát triển). Ngoài nó ra, mọi tài khoản đăng ký qua form đều là `learner`.

Đổi quyền của tài khoản khác:

```bash
npm run role                      # xem ai đang có quyền
npm run role -- demo admin        # cấp quyền cho tài khoản "demo"
npm run role -- demo learner      # thu hồi
```

Cả hai đường đều **buộc phải qua database**. Không có endpoint "tự phong admin" — bất kỳ ai biết đường dẫn đó đều chiếm được quyền.

Mật khẩu `123456` ngắn hơn mức tối thiểu 8 ký tự mà `RegisterRequest` bắt buộc, nên `scripts/seed-admin.mjs` ghi thẳng vào MySQL thay vì gọi `/api/auth/register`. Hạ mức tối thiểu xuống chỉ để tạo một tài khoản sẽ làm yếu mật khẩu của mọi người dùng. Đổi lại, script phải nhân bản hàm băm của backend (`ScryptPasswordEncoder`, cùng định dạng `scrypt$N$r$p$salt$hash` với bản Node.js cũ nên tài khoản cũ vẫn đăng nhập được) — nên bước cuối nó tự gọi `/api/auth/login` để chứng minh mã băm còn tương thích; lệch là báo lỗi ngay chứ không âm thầm tạo ra tài khoản không đăng nhập được.

### Khoá học

| Method | Đường dẫn | Việc |
|---|---|---|
| GET | `/api/admin/courses` | Danh sách **mọi** khoá (kể cả nháp) + danh sách ngôn ngữ |
| POST | `/api/admin/courses` | Tạo khoá mới (trạng thái `draft`) |
| GET | `/api/admin/courses/:id` | Toàn bộ cây chặng → phần → bài |
| PATCH | `/api/admin/courses/:id` | Đổi tên, mô tả, trạng thái, vị trí |
| DELETE | `/api/admin/courses/:id` | **409** nếu đã có học viên ghi danh |

### Chặng / phần / bài

| Method | Đường dẫn | Việc |
|---|---|---|
| POST | `/api/admin/sections` | Thêm chặng vào cuối khoá |
| PATCH · DELETE | `/api/admin/sections/:id` | Sửa · xoá |
| POST | `/api/admin/units` | Thêm phần vào cuối chặng |
| PATCH · DELETE | `/api/admin/units/:id` | Sửa · xoá |
| POST | `/api/admin/lessons` | Thêm bài vào cuối phần |
| GET · PATCH · DELETE | `/api/admin/lessons/:id` | Xem · sửa · xoá |
| PUT | `/api/admin/lessons/:id/exercises` | Đặt lại **toàn bộ** danh sách câu hỏi, theo thứ tự gửi lên |

`position` luôn do server tính (`MAX(position) + 1`), không nhận từ client — hai người soạn cùng bấm "thêm" thì client tự đoán số thứ tự sẽ đụng `UNIQUE (parent_id, position)`.

DELETE trả **409** nếu đã có học viên làm bài bên trong. Khoá ngoại để `ON DELETE CASCADE` nên xoá đi là mất luôn tiến độ của họ; bỏ xuất bản (`isPublished: false`) đạt cùng mục đích mà không phá dữ liệu.

### Câu hỏi

| Method | Đường dẫn | Việc |
|---|---|---|
| GET | `/api/admin/exercises?courseId=1&type=&q=&unusedOnly=` | Kho câu hỏi, kèm `usedIn` |
| POST | `/api/admin/exercises` | Soạn câu mới |
| GET | `/api/admin/exercises/:id` | Nội dung câu **kèm đáp án** |
| PUT | `/api/admin/exercises/:id` | Ghi đè toàn bộ nội dung |
| DELETE | `/api/admin/exercises/:id` | **409** nếu đang nằm trong bài học nào |
| GET | `/api/admin/media?q=` | Danh sách ảnh cho câu "chọn hình" |
| POST | `/api/admin/media` | **Tải ảnh lên** (multipart/form-data) |
| DELETE | `/api/admin/media/:id` | Xoá ảnh đã tải lên |

`GET /api/admin/exercises/:id` là endpoint **duy nhất** trả về đáp án đúng — ngược hẳn với mục 4 ở trên. Đó là lý do nó nằm dưới `/api/admin`.

### Payload theo hình dạng bài, không theo hình dạng bảng

Bảng `exercise_options` dùng chung cho cả 4 dạng, phân biệt bằng `role` và `pair_key` (xem `docs/DATABASE.md` mục 2.2). API quản trị **không** bắt người soạn tự điền những cột đó — nó nhận payload theo đúng cách người soạn nghĩ, rồi `ExerciseExpander` (module content) khai triển ra các hàng option:

```jsonc
// word_bank — server tách câu thành từng thẻ, thứ tự mảng CHÍNH LÀ đáp án
{ "type": "word_bank", "courseId": 1,
  "promptText": "Tôi thích táo",
  "tokens": ["I", "like", "apples"],
  "distractors": ["banana", "eat"] }

// matching_pairs — server tự sinh pair_key cho từng cặp
{ "type": "matching_pairs", "courseId": 1,
  "pairs": [{ "left": "rice", "right": "cơm" }, { "left": "fish", "right": "cá" },
            { "left": "soup", "right": "canh" }] }

// picture_selection
{ "type": "picture_selection", "courseId": 1, "promptText": "quả táo",
  "choices": [{ "label": "apple", "imageAssetId": 1, "isCorrect": true },
              { "label": "banana", "imageAssetId": 2, "isCorrect": false }] }

// fill_blank — promptText bắt buộc chứa "___"
{ "type": "fill_blank", "courseId": 1, "promptText": "She ___ my sister.",
  "choices": [{ "label": "is", "isCorrect": true }, { "label": "am", "isCorrect": false }] }
```

Cột `grader` **không** cho chọn: mỗi dạng bài chỉ có đúng một cách chấm (`word_bank` → `token_order`, `matching_pairs` → `set_match`, hai dạng còn lại → `choice`). Cho chọn tự do chỉ sinh ra tổ hợp không bao giờ chấm đúng.

### Tải ảnh lên

`POST /api/admin/media` nhận `multipart/form-data` với trường `file` (bắt buộc) và `altText` (tuỳ chọn).

| | |
|---|---|
| Định dạng | PNG, JPEG, GIF, WebP |
| Kích thước file | tối đa 2 MB |
| Cạnh ảnh | 32 – 4096 px |
| Nơi lưu | `public/media/upload/<sha256>.<ext>` |

**Định dạng được xác định từ nội dung file, không từ `file.type` hay đuôi file.** Cả hai thứ đó đều do trình duyệt gửi lên, tức là do người dùng kiểm soát; đặt tên `anh.png` cho một file HTML là đủ qua mặt việc kiểm tra đuôi. `ImageInspector` (module media) đọc chữ ký nhị phân của từng định dạng — và cùng lúc lấy luôn `width`/`height` cho bảng `media_assets`. Một phép đọc, hai việc: không có kẽ hở giữa "đã kiểm tra" và "đã lưu".

**Không nhận SVG.** SVG là XML, và XML đó chạy được `<script>`. Ảnh được phục vụ từ chính origin của ứng dụng (`/media/...`), nên một file SVG có script — khi ai đó mở thẳng đường dẫn ảnh — sẽ chạy trong ngữ cảnh của trang và đọc được cookie phiên. Đó là XSS lưu trữ. Vai trò `editor` cho phép thêm nội dung, không có nghĩa là cho phép chạy mã trên trình duyệt của người khác.

Các file SVG trong `public/media/img/` là chuyện khác: chúng nằm trong repo và đi qua review, không phải do form nhận vào. Muốn nhận SVG tải lên thì phải làm sạch bằng thư viện chuyên dụng, hoặc phục vụ ảnh từ một origin riêng.

**Tên file do server đặt, lấy từ SHA-256 của nội dung.** Tên người dùng gửi lên bị bỏ hoàn toàn — một cái tên như `../../../.env` mà được dùng để ghép đường dẫn thì ghi đè được file ngoài thư mục media. Lấy mã băm làm tên khiến cả lớp lỗi đó không tồn tại, và tiện thể **khử trùng lặp**: tải lại đúng một ảnh thì trả về `200` kèm `deduplicated: true` và id cũ, không tạo bản sao. Cột `media_assets.checksum` đã có sẵn trong schema từ đầu đúng cho việc này.

`DELETE` trả **409** nếu ảnh còn được câu hỏi dùng, hoặc nếu đó là ảnh có sẵn trong repo. Khoá ngoại của `exercise_options` để `ON DELETE SET NULL`, nghĩa là xoá ảnh sẽ âm thầm biến lựa chọn thành ô trống — câu hỏi vẫn hợp lệ với database nhưng người học nhìn thấy một ô rỗng không bấm được.

> **Giới hạn khi triển khai:** ảnh ghi thẳng xuống đĩa của máy chủ. Cách này chạy tốt trên VPS hay container có ổ đĩa gắn kèm, nhưng **không dùng được trên nền serverless** (Vercel, Lambda) vì hệ thống file ở đó chỉ đọc và biến mất sau mỗi lần khởi động. Đổi sang S3/R2 chỉ cần thay phần ghi file trong `MediaService` (module media) — `storage_key` cố ý không chứa tên miền nên dữ liệu không phải sửa gì.

Kiểm chứng bằng `npm run smoke:upload` — 37 assert: bốn định dạng (kể cả ba biến thể WebP), từ chối file HTML đổi tên, từ chối SVG, chặn tên file độc hại, khử trùng lặp, và xoá ảnh.

---

### Những gì bị từ chối (422)

Ràng buộc của MySQL không bắt được các lỗi này, nhưng chúng làm người học kẹt giữa bài:

- `fill_blank` / `picture_selection` không có **đúng một** đáp án đúng
- `fill_blank` thiếu dấu `___` trong đề bài
- `word_bank` có hai thẻ trùng chữ — chấm bài so theo *id* của thẻ, nên người học bấm đúng vẫn bị chấm sai
- `matching_pairs` ít hơn 3 hoặc nhiều hơn 6 cặp
- `picture_selection` có lựa chọn thiếu ảnh
- gắn cùng một câu hai lần vào một bài, hoặc gắn câu của khoá học khác

Kiểm chứng bằng `npm run smoke:admin` — 56 assert, chạy hết vòng đời: tạo khoá → soạn 4 dạng bài → gắn vào bài → xuất bản → **học viên làm và được chấm đúng cả 4 câu**. Bước cuối là phép thử quyết định: nếu `ExerciseExpander` sinh sai `role` hoặc `pair_key`, câu đó sẽ bị chấm SAI.

---

## 8. Cấu trúc mã nguồn

Backend theo kiến trúc **Spring Modulith**: mỗi package con trực tiếp của `com.example.backend` là một module, bên trong chia lớp `controller / dto / entity / mapper / repository / service` (+ `configuration`). Module khác chỉ được dùng các kiểu ở package gốc của module (API công khai); `ModularityTests` làm hỏng build nếu có vòng phụ thuộc hoặc một module chạm vào package nội bộ của module khác.

```
backend/src/main/java/com/example/backend/
  shared/     (OPEN) lỗi API + GlobalExceptionHandler, Patch/PatchReader, SeededRandom, Ulid, /api/health
  identity/   tài khoản, phiên đăng nhập, hồ sơ, cài đặt
              configuration/  SecurityConfig, SessionAuthenticationFilter, ScryptPasswordEncoder
              API: CurrentUser, UserDirectory, sự kiện UserRegistered / CurrentCourseChanged
  media/      media_assets, tải ảnh lên (ImageInspector đọc chữ ký nhị phân), phục vụ /media/upload/**
              API: MediaApi; SPI: MediaUsageProbe (module content cài đặt)
  content/    khoá/chặng/phần/bài/câu hỏi + toàn bộ /api/admin (trừ media)
              ExerciseExpander: payload soạn bài <-> hàng exercise_options
              API: ContentApi (chỉ đọc); SPI: LearnerActivityProbe (module learning cài đặt)
  learning/   ghi danh, cây bài học, phiên học, chấm bài (AnswerGrader), lọc đáp án (ExercisePresenter),
              tim (HeartService), chốt bài (CompletionService), chỉ số header
```

Chiều phụ thuộc: `learning → content → media`, `learning → identity`, mọi module → `shared`. Chỗ nào module "trên" cần hỏi module "dưới" (xoá khoá học: đã có ai học chưa? xoá ảnh: câu nào đang dùng?) thì module trên khai báo interface, module dưới cài đặt — không sinh vòng phụ thuộc.

```
scripts/smoke-api.mjs     test end-to-end 68 assert (luồng học viên, gồm CSRF)
scripts/smoke-admin.mjs   test end-to-end 56 assert (luồng quản trị)
scripts/smoke-upload.mjs  test end-to-end 37 assert (tải ảnh lên)
scripts/set-role.mjs      cấp/thu hồi quyền soạn nội dung
```

### Ba điểm kỹ thuật đáng lưu ý

**1. Chốt bài là một transaction có khoá hàng.** Bản Node.js cũ gọi stored procedure `sp_complete_lesson`; bản Spring viết lại cùng logic trong `CompletionService` với `@Transactional` + `SELECT ... FOR UPDATE` (`@Lock(PESSIMISTIC_WRITE)`) trên hàng phiên rồi tới `user_stats`. Không gọi procedure từ Spring vì nó tự `START TRANSACTION` bên trong — MySQL sẽ âm thầm commit transaction bên ngoài. Các procedure vẫn nằm trong `db/migration/V6__procedures.sql` để tham khảo.

**2. Kết nối MySQL chạy ở UTC.** URL JDBC đặt `connectionTimeZone=UTC&forceConnectionTimeZoneToSession=true`, và đồng hồ của ứng dụng (`Clock`) làm tròn tới giây — cột `TIMESTAMP` không lưu phần lẻ giây và MySQL *làm tròn* khi ghi, nên giá trị Java và database luôn trùng nhau. "Hôm nay" để tính streak vẫn theo múi giờ của người học.

**3. Sự kiện giữa module được nghe ĐỒNG BỘ.** `UserRegistered` dùng `@EventListener` (cùng transaction) chứ không phải `@ApplicationModuleListener` (bất đồng bộ, sau commit): hàng `user_stats` phải được tạo trong chính transaction đăng ký, nếu không sẽ có lúc tài khoản tồn tại mà không có tim.

---

## 9. Việc còn lại

- **Giới hạn tần suất** (rate limit) cho `/api/auth/login` và `/api/auth/register` trước khi lên production.
- **Lưu ảnh lên object storage** (S3/R2) — hiện ghi thẳng xuống đĩa máy chủ nên không deploy serverless được.
- **Nhật ký thao tác quản trị** — chưa ghi lại ai sửa gì lúc nào.
- **Nội dung** — 3 khoá (A1, A2, B1), 220 câu hỏi. Kiểm tra bằng `npm run check:content`.
