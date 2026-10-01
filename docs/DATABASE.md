# Thiết kế cơ sở dữ liệu — Web học tiếng Anh (Spring Boot + React + MySQL 8)

**Bản tối giản: 21 bảng.** Học + Tim + XP + Streak, 4 dạng bài tập.
Chưa có: gems/cửa hàng, nhiệm vụ hằng ngày, giải đấu, thành tựu, SRS, kết bạn.
Bản đầy đủ 44 bảng nằm ở `db/archive-full/` — xem mục 8 khi muốn thêm lại.

Đã dựng và chạy thử trên MySQL 8.0.40.

## Cách chạy

Schema do **Flyway** quản lý: backend chạy các file trong `db/migration/` lúc khởi động, theo thứ tự số phiên bản, và ghi từng file đã chạy vào bảng `flyway_schema_history`.

| File | Nội dung |
|---|---|
| `V1__init.sql` … `V7__ops.sql` | Bảng, view, stored procedure |
| `V8__seed_lookups.sql` | Cấu hình game, ngôn ngữ |
| `V9__seed_demo_course.sql`, `V10__seed_more_courses.sql` | 3 khoá học mẫu |

Kết quả: 21 bảng, 3 view, 5 stored procedure, 3 khoá học mẫu có đủ 4 dạng bài.

**Đổi schema = thêm file `V11__...sql` mới.** Không sửa file đã chạy: Flyway lưu checksum và sẽ từ chối khởi động khi nội dung file cũ thay đổi.

| Vùng | Bảng | Đặc tính | Chiến lược |
|---|---|---|---|
| Nội dung học | 9 bảng: `languages` … `exercise_options` | đọc rất nhiều, ghi rất ít | cache mạnh ở tầng app, ID nhỏ |
| Danh tính | 6 bảng: `users`, `user_settings`, `auth_*` | đọc vừa, ghi hiếm | tách khỏi vùng "nóng" |
| Chỉ số game | `user_stats` | ghi sau **mỗi câu trả lời** | hàng hẹp, update theo PK |
| Tiến độ & phiên | 5 bảng: `user_courses` … `session_answers` | ghi nhiều, tăng vô hạn | PK tổ hợp, chuẩn bị phân mảnh |
| Cấu hình | `app_config` | | đổi luật chơi không cần deploy |

---

## 1. Sơ đồ quan hệ

```mermaid
erDiagram
    LANGUAGES   ||--o{ COURSES : "vi -> en"
    COURSES     ||--o{ SECTIONS : "chia chặng"
    SECTIONS    ||--o{ UNITS : "chứa"
    UNITS       ||--o{ LESSONS : "node trên path"
    LESSONS     ||--o{ LESSON_EXERCISES : "thứ tự câu hỏi"
    EXERCISES   ||--o{ LESSON_EXERCISES : "tái sử dụng ở nhiều bài"
    EXERCISES   ||--o{ EXERCISE_OPTIONS : "thẻ từ / 4 ảnh / cặp nối"
    MEDIA_ASSETS ||--o{ EXERCISE_OPTIONS : "ảnh, audio"

    USERS ||--|| USER_STATS : "tim, XP, streak"
    USERS ||--|| USER_SETTINGS : "âm thanh, dark mode"
    USERS ||--o{ AUTH_ACCOUNTS : "OAuth"
    USERS ||--o{ AUTH_SESSIONS : "đăng nhập"
    USERS ||--o{ USER_COURSES : "ghi danh"
    USERS ||--o{ USER_LESSON_PROGRESS : "node đã xong"
    USERS ||--o{ USER_UNIT_PROGRESS : "đếm 3/5 bài"
    USERS ||--o{ LESSON_SESSIONS : "mỗi lần vào bài"
    LESSONS ||--o{ LESSON_SESSIONS : ""
    LESSON_SESSIONS ||--o{ SESSION_ANSWERS : "từng câu trả lời"
```

---

## 2. Tám quyết định thiết kế đáng chú ý

### 2.1. Câu hỏi là một *pool*, không thuộc sở hữu của bài học

`exercises` không có cột `lesson_id`. Quan hệ nằm ở bảng nối `lesson_exercises`.

Nếu gắn cứng câu hỏi vào bài, tính năng **bài luyện tập hồi tim** buộc phải nhân bản câu hỏi sang một bài ôn ảo. Khi đó sửa lỗi chính tả ở câu gốc không lan sang bản sao, và thống kê "câu này bao nhiêu % người sai" bị chia đôi.

Với pool: một hàng `exercises`, xuất hiện ở bài học chính, bài kiểm tra unit và bài luyện tập — tất cả trỏ về cùng một ID. Seed mẫu đã minh hoạ: câu `word_bank` id=1 dùng ở cả 3 bài.

### 2.2. Bốn dạng bài dùng chung *một* mô hình

Ba chỗ chứa dữ liệu, mỗi thứ vào đúng chỗ:

| Loại dữ liệu | Nơi lưu | Ví dụ |
|---|---|---|
| Chung mọi dạng, cần lọc | Cột thật của `exercises` | `type`, `difficulty`, `course_id` |
| Danh sách có thứ tự, cần đếm | `exercise_options` | thẻ từ, 4 ảnh, cặp nối |
| Riêng một dạng, không bao giờ WHERE | `config` JSON | `{"blankIndex":1}` |

Cột `role` trong `exercise_options` là chỗ phân biệt các dạng bài:

| Dạng | Lưu thế nào |
|---|---|
| **Xếp từ** (`word_bank`) | `role='token'` = thẻ thuộc đáp án, `position` chính là **thứ tự đúng**; `role='distractor'` = thẻ nhiễu. Client xáo trộn khi hiển thị. |
| **Nối cặp** (`matching_pairs`) | 2 hàng `pair_left`/`pair_right` cùng `pair_key` = 1 cặp đúng. Đổi 4 cặp thành 5 cặp = thêm 2 hàng, không sửa schema. |
| **Chọn ảnh** (`picture_selection`) | 4 hàng `role='choice'` có `image_asset_id` + `label`, đúng 1 hàng `is_correct=1`. |
| **Điền từ** (`fill_blank`) | `prompt_text` chứa `___`, 3 hàng `role='choice'`. |

Thêm dạng **nghe chép** sau này không phải sửa cấu trúc — chỉ 2 lệnh, không khoá bảng (ghi sẵn trong `V2__content.sql`):

```sql
ALTER TABLE exercises MODIFY type ENUM('word_bank','matching_pairs',
  'picture_selection','fill_blank','audio_dictation') NOT NULL, ALGORITHM=INSTANT;
ALTER TABLE exercises ADD COLUMN slow_audio_asset_id BIGINT UNSIGNED NULL;
```

Giá trị ENUM mới phải nằm ở **cuối** danh sách thì MySQL mới làm INSTANT được.

### 2.3. Tim hồi bằng phép tính, không bằng cron

Cách sai phổ biến: chạy job "mỗi 30 phút cộng 1 tim cho tất cả user" — với 100k user là 100k lượt UPDATE mỗi nửa giờ, phần lớn dành cho người đang ngủ.

Ở đây lưu `hearts` + `hearts_updated_at`, tính lúc đọc (`sp_sync_hearts`):

```
regen  = FLOOR(TIMESTAMPDIFF(SECOND, hearts_updated_at, NOW()) / 1800)
hearts = LEAST(max_hearts, hearts + regen)
```

Chi phí O(1) cho người đang chơi, **bằng 0** cho người không chơi. Phần dư thời gian được giữ lại: chờ 65 phút thì hồi 2 tim và vẫn còn 5 phút tích luỹ cho tim thứ 3 (đã test).

### 2.4. Tiến độ lưu "thưa", trạng thái khoá được suy ra

`user_lesson_progress` **không** có giá trị `locked`. Chỉ ghi hàng khi người dùng thực sự chạm vào bài — 500 bài × 100k user = 50 triệu hàng locked vô nghĩa nếu sinh sẵn.

Trạng thái node suy ra ở tầng app:

```
có hàng, status = completed                  -> Crown (đã xong)
không có hàng, node liền trước đã completed  -> Active (nảy/bounce)
còn lại                                      -> Locked (ổ khoá xám)
```

View `v_learning_path` đã tính sẵn `path_index` bằng `ROW_NUMBER()`, nên "node liền trước" chỉ là `path_index - 1`.

### 2.5. Chống cộng XP hai lần bằng khoá UNIQUE

`lesson_sessions.idempotency_key` là UUID do client sinh khi **bắt đầu** phiên. API hoàn thành bài dùng chính key đó, và `sp_complete_lesson` khoá hàng phiên bằng `SELECT ... FOR UPDATE` rồi kiểm tra `state`.

Người dùng bấm hai lần, mở hai tab, hay mạng retry — lần thứ hai trả về 0 XP và không đổi gì (đã test).

---

### 2.6. Phân quyền nằm trên `users`, không có bảng riêng

```sql
role ENUM('learner','editor','admin') NOT NULL DEFAULT 'learner'
```

Một cột ENUM thay vì bộ ba bảng `roles` / `permissions` / `role_permissions`. Hệ thống có đúng **hai** loại việc — học và soạn nội dung — nên mô hình RBAC đầy đủ chỉ thêm ba lần JOIN vào mọi lần kiểm tra quyền mà không diễn đạt thêm được gì.

`role` đi kèm hàng `users` vốn đã được nạp sẵn ở mỗi request (`getCurrentUser()` đọc nó cùng phiên đăng nhập), nên kiểm tra quyền **không tốn thêm truy vấn nào**. Đây cũng là lý do `role` nằm ở `users` chứ không ở `user_stats`: nó đọc nhiều, ghi gần như không bao giờ — đúng nhóm với email và tên đăng nhập.

Mở rộng sau này dùng `ALGORITHM=INSTANT` như với `exercises.type`:

```sql
ALTER TABLE users MODIFY role ENUM('learner','editor','admin','moderator')
  NOT NULL DEFAULT 'learner', ALGORITHM=INSTANT;
```

Thêm giá trị vào **cuối** danh sách ENUM là thao tác tức thì, không chép lại bảng.

**Tài khoản quản trị được tạo lúc dựng database**, không phải bằng SQL: `scripts/seed-admin.mjs` chạy ngay sau các file schema và seed, tạo `admin` / `123456`. Không làm bằng SQL được vì `password_hash` cần scrypt — MySQL không có hàm đó.

Ngoài tài khoản này, mọi tài khoản đăng ký qua form đều là `learner`; đổi quyền phải qua `npm run role -- <tài-khoản> admin`. Cả hai đường đều buộc phải có quyền truy cập database. Không mở endpoint "tự phong admin" — bất kỳ ai biết đường dẫn đó đều chiếm được quyền.

---

### 2.7. `media_assets.checksum` — khử trùng lặp ảnh

```sql
checksum CHAR(64) NULL COMMENT 'SHA-256 de khu trung lap khi upload'
```

Cột này nằm trong schema từ đầu nhưng để trống cho tới khi có chức năng tải ảnh. Giờ nó làm hai việc cùng lúc: mã băm vừa là **tên file** trên đĩa, vừa là **khoá tra trùng**.

Lấy mã băm làm tên file có ba cái lợi gộp lại: tên do server sinh nên không dùng được để leo thư mục, hai ảnh giống hệt nhau tự nhiên trỏ về cùng một file, và tra trùng chỉ là một lần đọc chỉ mục thay vì so từng byte.

Ảnh có sẵn từ các migration seed (`V8`–`V10`) để `checksum = NULL` — chúng không đi qua đường tải lên, và `NULL` trong MySQL không bằng `NULL` nên không bao giờ va vào nhau.

---

### 2.8. Ràng buộc nội dung mà MySQL không thể diễn đạt

Schema chặn được rất nhiều thứ, nhưng có một nhóm lỗi nó **không** bắt được — và đó lại đúng là nhóm làm người học kẹt giữa bài:

- câu chọn hình hay điền từ không có, hoặc có nhiều hơn một, đáp án đúng
- cặp nối thiếu vế trái hoặc vế phải
- `correct_answer` lệch với thứ tự các thẻ `token`
- `grader` không khớp dạng bài
- hai thẻ từ **giống hệt nhau**: chấm bài so theo `exercise_options.id`, nên người học bấm đúng vẫn có thể bị chấm sai
- ảnh khai trong `media_assets` nhưng không có file trên đĩa

Tất cả đều "hợp lệ" với khoá ngoại và CHECK constraint. Vì vậy có `npm run check:content` (trong `scripts/`) — 17 truy vấn, mỗi truy vấn phải trả về rỗng.

Một chi tiết bắt được nhờ chính bộ kiểm tra này: collation của database là `utf8mb4_0900_ai_ci`, **không phân biệt hoa thường**, nên `GROUP BY label` gộp `"The"` với `"the"`. Muốn tìm thẻ trùng y hệt phải dùng `GROUP BY BINARY label`. Phân biệt hai mức này là cần thiết: hai thẻ đọc y hệt nhau là lỗi thật, còn `"The"`/`"the"` thì người học nhìn thấy chữ hoa và phân biệt được — câu "The shop is on the left" cần đúng hai thẻ đó.

---

## 3. Truy vấn của từng màn hình

### `/learn` — cây bài học

Hai truy vấn, cả hai đều là index lookup:

```sql
-- (1) Cấu trúc path — cache được, chung cho mọi user cùng khoá học
SELECT * FROM v_learning_path WHERE course_id = ? ORDER BY path_index;

-- (2) Tiến độ riêng của user — range scan trên clustered index (user_id, lesson_id)
SELECT lesson_id, status, best_accuracy
  FROM user_lesson_progress WHERE user_id = ?;
```

Ghép ở tầng app. Truy vấn (1) cache theo `courses.content_version` nên chỉ chạy lại khi biên tập nội dung.

Header:

```sql
CALL sp_sync_hearts(?);                         -- hồi tim lười
SELECT * FROM v_user_header WHERE user_id = ?;  -- cờ, tim, XP, streak, vòng mục tiêu
```

Đếm "3/5 bài" trên header unit lấy từ `user_unit_progress` (PK lookup), không `COUNT`.

### `/lesson/[lessonId]` — làm bài

```sql
-- Câu hỏi theo đúng thứ tự
SELECT e.* FROM lesson_exercises le
  JOIN exercises e ON e.id = le.exercise_id
 WHERE le.lesson_id = ? AND e.is_active = 1
 ORDER BY le.position;

-- Lựa chọn / thẻ từ / cặp nối của tất cả câu trong bài
SELECT * FROM exercise_options
 WHERE exercise_id IN (...) ORDER BY exercise_id, position;
```

Lấy một lần khi mở phiên (`POST /api/lessons/:id/start`) rồi gửi cả bài xuống client — không gọi API mỗi câu.

> **Bảo mật:** không gửi `is_correct` / `correct_answer` xuống client. Lọc bỏ hai cột đó khi serialize, chấm ở server, trả về đúng/sai + `explanation`. Nếu không, mở DevTools là thấy đáp án và toàn bộ cơ chế tim/XP thành vô nghĩa.

### Bài luyện tập hồi tim

Bốc lại câu từ những bài đã hoàn thành, ưu tiên câu từng làm sai:

```sql
SELECT DISTINCT le.exercise_id
  FROM user_lesson_progress ulp
  JOIN lesson_exercises le ON le.lesson_id = ulp.lesson_id
 WHERE ulp.user_id = ? AND ulp.status = 'completed'
 ORDER BY RAND() LIMIT 5;
```

Tạo phiên với `mode = 'practice'`: sai không trừ tim, hoàn thành được +1 tim và +5 XP.

`ORDER BY RAND()` chấp nhận được ở quy mô này (vài trăm hàng của một user). Khi dữ liệu lớn thì đổi sang bốc ngẫu nhiên ở tầng app từ danh sách lesson_id đã học.

---

## 4. Chấm bài — cột `grader`

Server đọc `exercises.grader` để biết dùng thuật toán nào:

| `grader` | Dạng bài | Cách chấm |
|---|---|---|
| `choice` | chọn ảnh, điền từ | so `exercise_options.id` user chọn với hàng `is_correct = 1` |
| `token_order` | xếp từ | dãy `option.id` user xếp phải khớp dãy `role='token'` sắp theo `position` |
| `set_match` | nối cặp | tập `pair_key` của các cặp user nối phải bằng tập `pair_key` trong đề |
| `normalized` | (dành cho gõ tự do sau này) | bỏ hoa/thường, dấu câu, khoảng trắng thừa rồi so với `correct_answer` + `answer_alternatives` |
| `exact` | | so chuỗi nguyên vẹn |

---

## 5. Luồng ghi khi hoàn thành một bài học

Chạm 5 bảng, phải **nguyên tử** — nếu không sẽ có trường hợp XP đã cộng mà streak chưa cập nhật. `sp_complete_lesson()` gói tất cả trong một transaction:

```
BEGIN
 1. SELECT ... FROM lesson_sessions FOR UPDATE   -- khoá, chặn double-submit
    (state <> 'active' -> ROLLBACK, trả 0 XP, thoát)
 2. Tính XP: lesson.xp_reward + 5 nếu không mất tim nào
    (mode='practice' -> 5 XP và +1 tim thay vì XP bài học)
 3. UPDATE lesson_sessions -> completed
 4. UPSERT user_lesson_progress (accuracy, times_completed, perfect_count)
 5. UPSERT user_unit_progress   (chỉ khi lần đầu hoàn thành node)
 6. UPDATE user_courses         (xp_in_course, lessons_completed)
 7. Tính streak, UPDATE user_stats (XP, level, streak, bộ đếm)
COMMIT
```

`p_local_date` do tầng app truyền xuống (ngày theo `users.timezone`), không tự tính trong MySQL — vì bảng `mysql.time_zone` thường không được nạp trên RDS/PlanetScale, và vì streak phải theo lịch của người học chứ không theo UTC. Người ở Việt Nam học lúc 23:30 ngày 5/9 phải được tính cho ngày 5/9, dù UTC đã sang 6/9.

Luật streak:

| Tình huống | Kết quả |
|---|---|
| `last_activity_date` NULL | streak = 1 |
| = hôm nay | giữ nguyên (đã tính rồi) |
| = hôm qua | streak + 1 |
| xa hơn | streak = 1 (đứt chuỗi) |

`longest_streak` luôn giữ kỷ lục cũ. Nếu sau này thêm "Bảo hiểm streak" thì chèn một nhánh nữa vào đây.

Bản Spring Boot viết logic này ở tầng app (`CompletionService`) thay vì gọi stored procedure, và giữ **đúng thứ tự** trên trong một transaction duy nhất — thứ tự khoá tài nguyên nhất quán là thứ tránh deadlock.

---

## 6. Chỉ mục và lý do

| Index | Phục vụ | Vì sao hiệu quả |
|---|---|---|
| `user_lesson_progress` PK `(user_id, lesson_id)` | dựng path | clustered → toàn bộ tiến độ 1 người nằm liền kề, 1 range scan |
| `user_unit_progress` PK `(user_id, unit_id)` | header "3/5 bài" | PK lookup, không COUNT |
| `lesson_exercises` PK `(lesson_id, position)` | payload bài học | trả về đã sắp xếp sẵn, không filesort |
| `idx_units_course_order` | dựng path theo thứ tự | phủ course + published + thứ tự |
| `idx_sess_user_active (user_id, state)` | khôi phục bài đang dở | lọc trực tiếp, không quét lịch sử |
| `idx_ex_course_diff` | bốc câu cho bài luyện tập | lọc theo khoá học + độ khó |
| `uk_session_idem` | chống cộng XP hai lần | UNIQUE là cách chống double-submit rẻ nhất |

**Index cố ý *không* tạo:**
- Không index `session_answers.answered_at` — chỉ dùng cho job chạy đêm, quét tuần tự chấp nhận được; thêm index chỉ làm chậm đường ghi nóng nhất.
- Không FK từ `session_answers` sang `exercises` — bảng này sẽ phân mảnh (MySQL cấm FK trên bảng phân mảnh), và kiểm tra FK trên mỗi câu trả lời là chi phí không đáng.

---

## 7. Ước lượng dung lượng

Giả định 10.000 người dùng hoạt động, mỗi người 5 bài/ngày, 10 câu/bài:

| Bảng | Hàng/năm | Kích thước |
|---|---|---|
| `session_answers` | ~18 triệu | ~1,4 GB |
| `lesson_sessions` | ~1,8 triệu | ~200 MB |
| `user_lesson_progress` | ~5 triệu (tối đa) | ~300 MB |
| Toàn bộ nội dung học | ~50 nghìn | < 100 MB |

`session_answers` chiếm ~80% dung lượng. Đó là lý do bảng này được giữ hẹp nhất có thể và chuẩn bị sẵn để phân mảnh theo tháng (`V7__ops.sql`) — xoá dữ liệu quá 12 tháng bằng `DROP PARTITION` là tức thì, thay vì `DELETE` hàng triệu hàng gây khoá bảng.

---

## 8. Đường mở rộng — thêm lại từng nhóm

Schema hiện tại **không chặn** nhóm nào; mỗi nhóm là các bảng mới cộng vài dòng trong `sp_complete_lesson`. File gốc nằm ở `db/archive-full/`.

| Muốn thêm | Bảng cần chép sang | Sửa thêm |
|---|---|---|
| Lịch streak / heatmap 365 ngày | `user_daily_activity` | thêm 1 UPSERT vào `sp_complete_lesson` |
| Gems + cửa hàng + bảo hiểm streak | `shop_items`, `user_inventory`, `gem_transactions` | thêm cột `gems`, `streak_freezes` vào `user_stats` |
| Nhiệm vụ hằng ngày | `quest_templates`, `user_quests` | thêm 1 UPDATE vào `sp_complete_lesson` |
| Giải đấu / bảng xếp hạng | `leagues`, `league_cohorts`, `league_members`, `user_league_state` | thêm cột `weekly_xp`; cần job chốt tuần |
| Ôn tập giãn cách (SRS) | `vocabulary`, `exercise_vocabulary`, `user_vocabulary` | đổi cách bốc câu cho bài luyện tập |
| Hộp lỗi sai | `user_mistakes` | 1 UPSERT khi trả lời sai |
| Thành tựu | `achievements`, `achievement_tiers`, `user_achievements` | job đối chiếu ngưỡng |
| Kết bạn, thông báo, gói Plus | `user_follows`, `notifications`, `push_tokens`, `subscriptions` | |

Một lỗi đã biết trong bản archive: `sp_finalize_cohort` thưởng gem hạng 3 cho người có 0 XP. Nhớ sửa nếu bạn chép nhóm giải đấu sang.

---

## 9. Ghi chú triển khai với Spring Boot

- **Schema là nguồn sự thật.** Viết bằng SQL thuần có chủ đích (PK tổ hợp, thứ tự cột trong index, view dùng window function, ENUM). Hibernate chạy với `ddl-auto: none` — không bao giờ tự sửa bảng. Entity JPA ánh xạ lên schema có sẵn: khoá tổ hợp dùng `@EmbeddedId`, cột ENUM dùng `AttributeConverter` (mã chữ thường trong DB, hằng viết HOA trong Java), cột JSON đọc/ghi nguyên chuỗi.
- **Entity chỉ tham chiếu bằng id qua ranh giới module.** `users.current_course_id`, `exercise_options.image_asset_id`... là `Integer`/`Long` chứ không phải `@ManyToOne`: bảng thuộc module nào thì chỉ module đó có entity; module khác hỏi qua API (`ContentApi`, `MediaApi`).
- **Kết nối ở UTC.** URL JDBC đặt `connectionTimeZone=UTC&forceConnectionTimeZoneToSession=true`; cột `TIMESTAMP` ánh xạ sang `Instant`, cột `DATE` (`last_activity_date`) sang `LocalDate` tính theo múi giờ người học.
- **Khoá hàng thay cho stored procedure.** Luồng ghi nóng (trừ tim, chốt bài) dùng `@Lock(PESSIMISTIC_WRITE)` = `SELECT ... FOR UPDATE` trong `@Transactional`. Ba procedure trong `V6__procedures.sql` giữ lại để tham khảo; xem bảng đối chiếu ở đầu `FLOWS.md`.
- **Pool:** HikariCP, cỡ pool đọc từ `DB_POOL_SIZE` (mặc định 10).
- **Job định kỳ:** `sp_nightly_cleanup()` mỗi đêm (đóng phiên treo, dọn session hết hạn) và `sp_refresh_exercise_stats()` để biết câu nào tỉ lệ sai bất thường — chưa được lên lịch; có thể gọi từ một `@Scheduled` trong module learning.
