# API — Web học tiếng Anh

Next.js 16 (App Router) + MySQL 8. Tất cả 20 endpoint đã được kiểm thử end-to-end: `npm run smoke` → **65 pass / 0 fail**.

## Chạy dự án

```bash
npm install
# .env.local đã có sẵn thông tin kết nối MySQL cục bộ
npm run dev          # http://localhost:3000

npm run typecheck    # tsc --noEmit
npm run lint
npm run smoke        # test toàn bộ API (cần dev server đang chạy)
```

## Quy ước chung

- Mọi request/response dùng JSON. Xác thực bằng cookie `ht_session` (httpOnly, sameSite=lax).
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
Danh sách khoá học đã xuất bản, kèm tình trạng ghi danh nếu đã đăng nhập.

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
`displayName`, `avatarUrl`, `timezone`, `currentCourseId`, `dailyXpGoal` — gửi phần nào cập nhật phần đó.

### `GET` / `PATCH /api/me/settings`
`soundEffects`, `hapticFeedback`, `animations`, `theme`, `reminderEnabled`, `reminderTime`.

### `GET /api/me/history?limit=20`
Lịch sử học gần đây.

### `GET /api/health`
`{ "status": "healthy", "database": "up", "latencyMs": 1 }`

---

## 7. Cấu trúc mã nguồn

```
src/lib/db.ts            pool mysql2, query/transaction/callProcedure
src/lib/auth.ts          scrypt + phiên đăng nhập (DB lưu SHA-256 của token)
src/lib/http.ts          ApiError, wrapper route(), parseBody
src/lib/grader.ts        5 thuật toán chấm bài
src/lib/exercises.ts     nạp câu hỏi + LỌC SẠCH đáp án trước khi gửi client
src/lib/sessionPayload.ts  dựng payload phiên, bốc câu cho bài luyện tập
src/lib/learning.ts      kiểm tra mở khoá, dựng learning path, đếm tiến độ
src/lib/hearts.ts        đồng bộ tim lười, trừ tim, đếm ngược
src/lib/config.ts        đọc app_config (cache 60s)
src/lib/datetime.ts      ngày theo múi giờ người học
src/lib/validation.ts    schema zod cho mọi endpoint
scripts/smoke-api.mjs    test end-to-end 65 assert
```

### Ba điểm kỹ thuật đáng lưu ý

**1. `callProcedure` phải dùng chung một kết nối.** Tham số OUT của MySQL đi qua biến phiên `@ten`, mà biến phiên gắn với *một* kết nối cụ thể. Gọi `CALL` rồi `SELECT @out` thành hai lệnh riêng trên pool thì hai lệnh có thể rơi vào hai kết nối khác nhau và `SELECT` trả về `NULL`.

**2. Pool đặt `timezone: "Z"` và `dateStrings: ["DATE"]`.** Nếu để driver tự đổi cột `DATE` thành `Date` của JS, nó gắn 00:00 giờ máy chủ và ngày có thể lùi một đơn vị — streak sẽ tính sai.

**3. Pool được cache ở `globalThis` trong dev.** Next.js nạp lại module mỗi lần sửa file; không cache thì mỗi lần hot-reload lại mở thêm 10 kết nối cho tới khi MySQL từ chối.

---

## 8. Việc còn lại

- **Giao diện React** — toàn bộ `/learn`, `/lesson/[id]`, header, footer phản hồi xanh/đỏ.
- **Ảnh và audio thật** — seed đang trỏ tới `img/vocab/apple.webp`… trong `/public/media/`, chưa có file.
- **Giới hạn tần suất** (rate limit) cho `/api/auth/login` và `/api/auth/register` trước khi lên production.
- **Nội dung học** — hiện chỉ có 1 unit, 3 bài, 6 câu hỏi mẫu.
