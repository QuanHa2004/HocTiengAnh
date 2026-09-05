# Luồng nghiệp vụ

Tài liệu này mô tả **hệ thống chạy như thế nào** — từ lúc người dùng bấm Đăng ký cho tới lúc XP được cộng vào database.

Ba tài liệu còn lại trả lời câu hỏi khác: [`DATABASE.md`](DATABASE.md) giải thích *dữ liệu được lưu ra sao*, [`API.md`](API.md) liệt kê *các endpoint*, [`UI.md`](UI.md) nói về *giao diện*. Tài liệu này nối chúng lại thành các luồng có đầu có cuối.

**Nguyên tắc bao trùm mọi luồng dưới đây:** giao diện chỉ là lớp trải nghiệm, mọi ràng buộc đều được kiểm lại ở server. Vẽ ổ khoá xám trên cây bài học không ngăn được ai gọi thẳng `POST /api/lessons/999/start`.

---

## Mục lục

| # | Luồng | Nhân vật |
|---|---|---|
| 1 | [Đăng ký và phiên đăng nhập](#1-đăng-ký-và-phiên-đăng-nhập) | Khách |
| 2 | [Chọn và ghi danh khoá học](#2-chọn-và-ghi-danh-khoá-học) | Học viên |
| 3 | [Mở khoá bài học](#3-mở-khoá-bài-học) | Học viên |
| 4 | [Vòng đời một phiên học](#4-vòng-đời-một-phiên-học) | Học viên |
| 5 | [Chấm một câu trả lời](#5-chấm-một-câu-trả-lời) | Học viên |
| 6 | [Chốt bài: XP, streak, tiến độ](#6-chốt-bài-xp-streak-tiến-độ) | Học viên |
| 7 | [Tim: mất, hồi, và lối thoát](#7-tim-mất-hồi-và-lối-thoát) | Học viên |
| 8 | [Mục tiêu ngày và cấp độ](#8-mục-tiêu-ngày-và-cấp-độ) | Học viên |
| 9 | [Bỏ dở và khôi phục](#9-bỏ-dở-và-khôi-phục) | Học viên |
| 10 | [Soạn nội dung](#10-soạn-nội-dung) | Biên tập viên |
| 11 | [Tải ảnh lên](#11-tải-ảnh-lên) | Biên tập viên |

Cuối tài liệu có [bảng bất biến](#những-điều-luôn-đúng) — các quy tắc phải luôn đúng ở mọi thời điểm, và [một sai lệch đã biết](#một-sai-lệch-đã-biết).

---

## 1. Đăng ký và phiên đăng nhập

```mermaid
sequenceDiagram
    participant B as Trình duyệt
    participant A as POST /api/auth/register
    participant D as MySQL

    B->>A: email, mật khẩu, tên đăng nhập, múi giờ
    A->>D: kiểm tra email/username đã tồn tại?
    D-->>A: chưa
    Note over A,D: MỘT transaction
    A->>D: INSERT users (password_hash = scrypt)
    A->>D: INSERT user_stats
    A->>D: INSERT user_settings
    A->>D: INSERT user_courses (nếu có courseId)
    A->>D: INSERT auth_sessions (SHA-256 của token)
    A-->>B: 201 + cookie ht_session (token gốc)
```

**Bốn bảng phải được tạo trong cùng một transaction.** Thiếu hàng `user_stats` thì tài khoản đăng nhập được nhưng không có tim, và mọi lời gọi `sp_sync_hearts` sau đó đều rỗng — một lỗi rất khó truy vì đăng nhập vẫn thành công.

**Cookie chứa token gốc, database chỉ lưu SHA-256 của nó.** Ai đọc được bảng `auth_sessions` cũng không mạo danh được ai. Cùng một cách nghĩ với mật khẩu.

**Múi giờ là bắt buộc, không phải tuỳ chọn.** Nó quyết định "hôm nay" là ngày nào khi tính streak và mục tiêu ngày (mục 8). Mặc định `Asia/Ho_Chi_Minh`.

Đăng nhập chấp nhận **email hoặc tên đăng nhập** ở cùng một trường `identifier`. Đăng xuất xoá hàng `auth_sessions` chứ không chỉ xoá cookie — nếu không, token bị lộ vẫn dùng được tới lúc hết hạn.

Phiên sống `SESSION_TTL_DAYS` ngày (mặc định 30).

---

## 2. Chọn và ghi danh khoá học

Học viên xem `/courses`, bấm vào một khoá → `POST /api/courses/:id/enroll`.

Ghi danh là **idempotent**: `INSERT ... ON DUPLICATE KEY UPDATE is_active = 1`. Bấm hai lần không tạo hai hàng, và ghi danh lại một khoá đã bỏ thì bật lại chứ không mất tiến độ cũ.

Có một đường ghi danh **ngầm**: `POST /api/lessons/:id/start` gọi `ensureEnrolled()` trước khi mở phiên. Người dùng vào thẳng đường dẫn một bài học của khoá chưa ghi danh vẫn học được, hệ thống tự ghi danh giúp. Không có bước này thì họ gặp lỗi khoá ngoại mà không hiểu vì sao.

`users.current_course_id` là khoá đang mở, hiện ở header. Bài luyện tập dùng cột này khi client không gửi `courseId`.

---

## 3. Mở khoá bài học

Cây bài học là một **dãy tuyến tính**. View `v_learning_path` đánh số `path_index` bằng `ROW_NUMBER()` theo thứ tự chặng → phần → bài, nên mọi bài trong một khoá có một số thứ tự duy nhất.

Quy tắc chỉ có một câu:

> Node thứ `n` mở khi node thứ `n-1` đã `completed`. Node thứ 1 luôn mở.

```mermaid
stateDiagram-v2
    [*] --> locked
    locked --> active: bài liền trước hoàn thành
    active --> completed: chốt bài thành công
    completed --> completed: học lại (giữ nguyên trạng thái)
```

**Trạng thái node không được lưu.** Không có cột `status` nào cho "locked". `buildLearningPath()` đi một lượt theo `path_index`: node `completed` thì giữ nguyên, node chưa xong **đầu tiên** thành `active`, mọi node sau đó là `locked`. Vì vậy luôn có **đúng một** node `active`.

Lý do không lưu: một khoá 57 bài × 10.000 người học = 570.000 hàng "locked" không mang thông tin gì. Xem `DATABASE.md` mục 2.4.

Kiểm tra thật nằm ở `assertLessonUnlocked()` trong `src/lib/learning.ts`, được `POST /api/lessons/:id/start` gọi. Trả **403 `LESSON_LOCKED`** nếu chưa tới lượt.

---

## 4. Vòng đời một phiên học

Mỗi lần vào bài tạo một hàng `lesson_sessions`. Đây là luồng trung tâm của cả hệ thống.

```mermaid
stateDiagram-v2
    [*] --> active: POST /lessons/:id/start
    active --> active: POST /sessions/:id/answer
    active --> completed: POST /sessions/:id/complete
    active --> failed: hết tim giữa chừng
    active --> abandoned: bấm X thoát bài
    completed --> [*]
    failed --> [*]
    abandoned --> [*]
```

### Ba lớp kiểm tra khi mở phiên

`POST /api/lessons/:lessonId/start` kiểm tra theo đúng thứ tự này, không lớp nào được bỏ:

1. **Bài đã xuất bản** và thuộc khoá đã xuất bản (`is_published = 1`, `courses.status = 'published'`)
2. **Node đã mở khoá** (mục 3)
3. **Còn tim** — hết tim trả 403 `NO_HEARTS`

Rồi mới tới hai lớp chống trùng phiên:

| Tình huống | Xử lý |
|---|---|
| Cùng `idempotencyKey` gửi lại | Trả về **đúng phiên cũ**, `resumed: true` |
| Còn phiên `active` của chính bài này | Tiếp tục phiên đó, không mở phiên chồng lên |

`idempotencyKey` là UUID do client sinh, có `UNIQUE` trên `lesson_sessions.idempotency_key`. Mạng chập chờn hay người dùng bấm hai lần đều không tạo hai phiên — và không mất tiến độ đã làm.

### Câu hỏi gửi xuống trình duyệt

Danh sách câu được cắt bằng `LIMIT lessons.exercise_count`. Trước khi gửi đi, `toClientExercise()` **lọc sạch đáp án**: bỏ `is_correct`, `correct_answer`, `pair_key`, và gộp `token` với `distractor` thành một mảng `chips` đã trộn — vì với dạng xếp câu, chính cột `role` là đáp án.

### Vòng lặp phía client

```mermaid
sequenceDiagram
    participant U as Người học
    participant C as LessonRunner
    participant S as Server

    loop tới khi đủ số câu đúng
        U->>C: chọn đáp án
        C->>S: POST /answer
        S-->>C: đúng/sai + đáp án đúng (chỉ khi sai)
        alt sai
            C->>C: đẩy câu này xuống CUỐI hàng đợi
        end
        U->>C: bấm Tiếp tục
    end
    C->>S: POST /complete
```

**Câu sai được làm lại.** Client đẩy nó xuống cuối hàng đợi. Server đếm bằng `COUNT(DISTINCT exercise_id) WHERE is_correct = 1`, nên trả lời đúng cùng một câu hai lần chỉ tính một. Không có `DISTINCT` thì người dùng có thể trả lời đi trả lời lại một câu dễ để kết thúc bài sớm.

---

## 5. Chấm một câu trả lời

`POST /api/sessions/:sessionId/answer` — **toàn bộ việc chấm nằm ở server**. Client chỉ gửi lên id các lựa chọn nó đã bấm.

```mermaid
sequenceDiagram
    participant C as Client
    participant A as /answer
    participant D as MySQL

    C->>A: exerciseId + đáp án đã chọn
    A->>D: câu này có thuộc phiên không?
    A->>A: gradeAnswer() theo cột grader
    A->>D: INSERT session_answers
    alt sai VÀ không phải luyện tập
        A->>D: CALL sp_lose_heart
    end
    A->>D: UPDATE lesson_sessions (đếm đúng/sai/combo)
    alt hết tim
        A->>D: UPDATE state = 'failed'
    end
    A-->>C: kết quả + đáp án đúng (chỉ khi sai)
```

### Bốn cách chấm

Cột `exercises.grader` quyết định, và nó **không cho người soạn chọn** — mỗi dạng bài chỉ có đúng một cách chấm:

| Dạng bài | grader | Cách so |
|---|---|---|
| Xếp câu | `token_order` | Dãy id thẻ phải trùng **cả phần tử lẫn thứ tự** với các option `role='token'` sắp theo `position` |
| Nối cặp | `set_match` | Tập cặp người học nối phải trùng tập `pair_key` |
| Chọn hình, Điền từ | `choice` | Id đã chọn phải là option có `is_correct = 1` |

### Hai lớp chống gian lận

**Câu phải thuộc phạm vi của phiên.** Không có bước này thì người dùng gửi lên `exerciseId` của câu dễ nhất trong khoá và trả lời đúng đủ số lần để hoàn thành bất kỳ bài nào. Với phiên học thường, câu phải nằm trong `lesson_exercises` của bài đó. Với phiên luyện tập, câu phải thuộc một bài người đó **đã hoàn thành**.

**Đáp án chỉ lộ ra khi đã trả lời sai.** Phản hồi trả `expected` và `explanation` với `null` khi đúng — không có gì để rò rỉ trước khi người học tự trả lời.

---

## 6. Chốt bài: XP, streak, tiến độ

`POST /api/sessions/:sessionId/complete`. Route làm ba việc mà stored procedure không làm được, rồi giao phần còn lại cho `sp_complete_lesson`:

1. Xác minh người học **thực sự** đã trả lời đúng đủ số câu (`distinctCorrectCount >= total_exercises`) — chống gọi thẳng API để lấy XP
2. Tính "hôm nay" theo múi giờ người học rồi truyền xuống
3. So sánh cấp độ trước/sau để biết có hiện màn hình "lên cấp" không

`sp_complete_lesson` là **một transaction chạm 5 bảng**:

```mermaid
flowchart TD
    A["SELECT ... FOR UPDATE<br/>khoá hàng phiên"] --> B{state = 'active'?}
    B -- không --> Z["ROLLBACK, trả 0 XP<br/>(idempotent)"]
    B -- có --> C["Tính XP thưởng"]
    C --> D["1. lesson_sessions → completed"]
    D --> E["2. user_lesson_progress<br/>user_unit_progress<br/>user_courses"]
    E --> F["3. Tính streak"]
    F --> G["4. user_stats: XP, cấp,<br/>bộ đếm, streak"]
    G --> H[COMMIT]
```

**`SELECT ... FOR UPDATE` rồi kiểm tra `state`** là cách chống cộng XP hai lần. Người dùng mở hai tab, mạng retry, bấm hai lần — lần thứ hai thấy `state <> 'active'` nên thoát êm với 0 XP, không đổi gì.

### XP thưởng

| Loại | XP |
|---|---|
| Bài học thường | `lessons.xp_reward` = **10** |
| Bài kiểm tra phần | `lessons.xp_reward` = **20** |
| Bài luyện tập | **5** cố định |
| Thưởng thêm | **+5** nếu không mất tim nào (`hearts_lost = 0`) |

Một bài học hoàn hảo = 15 XP, bài kiểm tra hoàn hảo = 25 XP.

### Streak

Tính theo `last_activity_date` so với ngày hôm nay **trong múi giờ của người học**:

| Điều kiện | Kết quả |
|---|---|
| `last_activity_date IS NULL` | streak = 1 (ngày học đầu tiên) |
| Bằng hôm nay | giữ nguyên (hôm nay đã tính rồi) |
| Bằng hôm qua | streak + 1 |
| Xa hơn | streak = 1 (đứt chuỗi, đếm lại) |

`longest_streak` dùng `GREATEST` nên chỉ tăng, không tụt.

### Hoàn thành phần học

Chỉ **lần đầu** hoàn thành một bài mới tăng `user_unit_progress.lessons_completed`. Học lại bài cũ không đẩy bộ đếm lên nữa. Khi bộ đếm chạm `units.lesson_count` thì phần được đánh dấu xong, và API trả `unitCompleted: true` để giao diện ăn mừng.

---

## 7. Tim: mất, hồi, và lối thoát

**Không có cron nào cộng tim cho ai.** Tim được tính **lười** tại thời điểm đọc:

```
số tim hồi = FLOOR( (bây giờ − hearts_updated_at) / regen_seconds )
hearts     = LEAST(max_hearts, hearts + số tim hồi)
```

`regen_seconds` lấy từ `app_config`, mặc định **1800** (30 phút/tim). `sp_sync_hearts` phải được gọi **trước mọi thao tác đọc/ghi liên quan tới tim**.

Chi phí: O(1) cho người đang hoạt động, **0 cho người không hoạt động**. Một job quét toàn bộ user mỗi 30 phút sẽ tốn kém mà không phục vụ ai.

Hai chi tiết dễ sai:

- **Phần dư thời gian được giữ lại.** `hearts_updated_at` được đẩy lên đúng `v_regen × interval` giây, không phải `NOW()` — nếu không, người học chờ 29 phút rồi mở app sẽ mất sạch tiến độ hồi tim đó.
- **Lúc đầy tim thì `hearts_updated_at` mới được đặt lại `NOW()`.** Đồng hồ hồi tim chỉ bắt đầu chạy từ khi mất tim đầu tiên.

### Lối thoát khi hết tim

```mermaid
flowchart LR
    A[Trả lời sai] --> B[sp_lose_heart]
    B --> C{còn tim?}
    C -- có --> D[Học tiếp]
    C -- hết --> E["Phiên → failed<br/>Không lấy được XP"]
    E --> F["/practice"]
    F --> G["Hoàn thành bài ôn<br/>+1 tim, +5 XP"]
    G --> A
```

Bài luyện tập khác bài học ở **ba điểm**, và cả ba đều nhằm biến nó thành lối thoát:

1. Không cần còn tim mới được vào
2. Trả lời sai **không** bị trừ tim
3. Hoàn thành được **+1 tim** và +5 XP

Câu hỏi bốc từ những bài người đó **đã hoàn thành** trong khoá — nên bản tối giản không cần bảng lặp lại ngắt quãng (SRS). Danh sách được tái tạo bằng hạt giống là `session.id`, nên đóng trình duyệt giữa chừng rồi vào lại vẫn ra đúng những câu đó.

---

## 8. Mục tiêu ngày và cấp độ

**Mục tiêu** lưu ở `user_stats.daily_xp_goal`, mặc định 30. Trang Hồ sơ cho chọn 4 mức (10 / 20 / 30 / 50); vòng tròn tiến độ nằm ở trang Học.

**`today_xp` reset không cần cron**, bằng hai lớp:

*Lúc ghi* — trong `sp_complete_lesson`:

```sql
today_xp = IF(last_activity_date = p_local_date, today_xp + v_xp, v_xp)
```

Sang ngày mới thì `last_activity_date` khác hôm nay nên `today_xp` bị **gán đè** thay vì cộng dồn. Mẹo ở đây: `last_activity_date` được gán **sau cùng** trong cùng câu `UPDATE`, mà MySQL đánh giá các vế `SET` từ trái sang phải — nên dòng `today_xp` vẫn đọc được giá trị cũ.

*Lúc đọc* — `getHeaderStats()`:

```ts
const todayXp = row.last_activity_date === today ? row.today_xp : 0;
```

Cần lớp này vì nếu hôm nay chưa học bài nào thì cột `today_xp` vẫn giữ con số của hôm qua.

**Cấp độ** theo đường cong căn bậc hai: `level = FLOOR(SQRT(total_xp / 50)) + 1`. Mốc lên cấp là 50, 200, 450, 800, 1250 XP… Dùng `GREATEST` nên cấp đã lên thì không tụt.

> Công thức này đang có sai lệch — xem [mục cuối](#một-sai-lệch-đã-biết).

Bài luyện tập **cũng tính vào mục tiêu ngày**: khối cộng chỉ số cuối thủ tục chạy cho mọi chế độ.

---

## 9. Bỏ dở và khôi phục

Bấm dấu X → `POST /api/sessions/:id/abandon` → `state = 'abandoned'` ngay, không chờ job đêm dọn. Nếu chờ, lần vào lại sẽ bị hỏi "khôi phục bài đang dở?" một cách vô nghĩa.

`GET /api/sessions/active` tìm phiên còn `active` để giao diện mời học tiếp.

Khi khôi phục, client lấy `answeredExerciseIds` từ payload và **lọc bỏ những câu đã trả lời đúng** — người học không phải làm lại từ đầu.

`sp_nightly_cleanup` (trong `06_ops.sql`) dọn những phiên `active` bị bỏ quên quá lâu — trường hợp người dùng đóng tab mà không bấm X.

---

## 10. Soạn nội dung

Từ đây trở đi là luồng của **biên tập viên**, không phải học viên.

### Phân quyền

`users.role` có ba giá trị: `learner` (mặc định), `editor`, `admin`. Hiện `editor` và `admin` quyền như nhau; tách sẵn hai bậc để sau này thêm việc chỉ admin được làm.

Chặn ở **hai tầng độc lập**:

| Tầng | Cơ chế | Hành vi |
|---|---|---|
| Trang | `src/app/admin/layout.tsx` | Học viên bị đưa về `/learn` — với họ khu quản trị không tồn tại |
| API | `requireEditor()` trong từng route | 401 nếu chưa đăng nhập, 403 nếu chỉ là học viên |

Tầng trang **chỉ là trải nghiệm**. Giấu nút bấm không phải là phân quyền.

`npm run db:setup` tạo sẵn tài khoản `admin` / `123456`. Ngoài nó ra, cấp quyền phải qua `npm run role -- <tài-khoản> admin`. Không có endpoint "tự phong admin" — ai biết đường dẫn đó đều chiếm được quyền.

### Cây nội dung

```mermaid
flowchart LR
    C[Khoá học] --> S[Chặng]
    S --> U[Phần]
    U --> L[Bài học]
    L -. lesson_exercises .-> E[Câu hỏi]
    E -. thuộc kho của .-> C
```

Câu hỏi **không thuộc sở hữu** của bài học. Chúng nằm trong kho của khoá, gắn vào bài qua bảng nối — nên một câu dùng lại được ở nhiều bài, và bài luyện tập bốc câu từ kho mà không cần biết bài nào.

`position` luôn do **server** tính (`MAX(position) + 1`), không nhận từ client. Hai người soạn cùng bấm "thêm" mà client tự đoán số thứ tự sẽ đụng `UNIQUE (parent_id, position)`.

### Soạn một câu hỏi

Đây là chỗ đáng chú ý nhất của luồng quản trị. Bảng `exercise_options` dùng chung cho cả 4 dạng bài, phân biệt bằng `role` và `pair_key`. **API không bắt người soạn tự điền những cột đó** — nó nhận payload theo đúng hình dạng của từng dạng bài, rồi `src/lib/adminContent.ts` khai triển ra các hàng option:

```mermaid
flowchart LR
    A["tokens: I / like / apples<br/>distractors: banana"] --> B[expandExercise]
    B --> C["4 hàng exercise_options<br/>role=token position=1..3<br/>role=distractor position=4"]
```

Bắt người soạn tự điền `role`/`pair_key`/`position` là cách chắc chắn sinh ra dữ liệu hỏng: một câu nối cặp thiếu vế phải, một câu chọn hình có hai đáp án đúng — cả hai **đều lọt qua ràng buộc của MySQL** nhưng làm người học kẹt giữa bài.

Vì cùng một hàm sinh ra dữ liệu mà `src/lib/grader.ts` sẽ đọc, mọi câu tạo qua giao diện quản trị chắc chắn chấm được.

### Những gì bị từ chối

Nhóm lỗi mà schema không diễn đạt được, phải chặn ở tầng ứng dụng:

- không có, hoặc có nhiều hơn một, đáp án đúng
- câu điền từ thiếu dấu `___`
- hai thẻ từ **giống hệt nhau** — chấm bài so theo *id* của thẻ, nên người học bấm đúng vẫn có thể bị chấm sai
- nối cặp ít hơn 3 hoặc nhiều hơn 6 cặp
- gắn cùng một câu hai lần vào một bài, hoặc gắn câu của khoá khác

Kiểm lại toàn bộ nội dung đang có bằng `npm run check:content` — 17 truy vấn, mỗi cái phải trả về rỗng.

### Xuất bản và xoá

Nội dung mới mặc định ở trạng thái **nháp**; học viên chỉ thấy sau khi xuất bản. Nút xuất bản một bài bị khoá khi bài **chưa có câu hỏi nào** — vào bài rỗng sẽ gặp lỗi ngay.

**Xoá bị chặn (409) khi đã có học viên học bên trong.** Khoá ngoại để `ON DELETE CASCADE` nên xoá đi là mất luôn tiến độ của họ. Bỏ xuất bản đạt cùng mục đích mà không phá dữ liệu.

Sửa nội dung một câu hỏi **không** ảnh hưởng lịch sử làm bài: `session_answers` cố ý không có khoá ngoại tới `exercises`.

---

## 11. Tải ảnh lên

`POST /api/admin/media` nhận `multipart/form-data`. Chỉ dùng cho câu **chọn hình**.

```mermaid
flowchart TD
    A[File từ trình duyệt] --> B{≤ 2 MB?}
    B -- không --> X[400]
    B -- có --> C["readImageMeta()<br/>đọc chữ ký nhị phân"]
    C -- không nhận ra --> X
    C -- PNG/JPEG/GIF/WebP --> D{cạnh 32–4096 px?}
    D -- không --> X
    D -- có --> E["SHA-256 nội dung"]
    E --> F{checksum đã có?}
    F -- có --> G["200 + id cũ<br/>deduplicated"]
    F -- chưa --> H["Ghi upload/&lt;hash&gt;.&lt;ext&gt;<br/>INSERT media_assets"]
```

**Định dạng xác định từ nội dung file, không từ `file.type` hay đuôi file.** Cả hai thứ đó đều do trình duyệt gửi lên; đặt tên `anh.png` cho một file HTML là đủ qua mặt việc kiểm tra đuôi. `readImageMeta()` đọc chữ ký nhị phân và **cùng lúc** lấy `width`/`height` — một phép đọc, hai việc, không có kẽ hở giữa "đã kiểm tra" và "đã lưu".

**Không nhận SVG.** SVG là XML và chạy được `<script>`. Ảnh phục vụ từ chính origin của ứng dụng, nên một SVG có script — khi ai đó mở thẳng đường dẫn ảnh — sẽ chạy trong ngữ cảnh trang và đọc được cookie phiên. Vai trò `editor` cho phép thêm nội dung, không có nghĩa là cho phép chạy mã trên trình duyệt của người khác.

**Tên file lấy từ SHA-256 của nội dung**, tên người dùng gửi lên bị bỏ hoàn toàn — một cái tên như `../../../.env` mà dùng để ghép đường dẫn thì ghi đè được file ngoài thư mục media. Tiện thể khử trùng lặp.

Xoá ảnh trả **409** nếu còn câu hỏi dùng nó: khoá ngoại để `ON DELETE SET NULL` nên xoá sẽ âm thầm biến lựa chọn thành ô trống — câu hỏi vẫn hợp lệ với database nhưng người học thấy một ô rỗng không bấm được.

> **Giới hạn:** ảnh ghi thẳng xuống đĩa máy chủ. Chạy tốt trên VPS hay container có ổ đĩa gắn kèm, **không dùng được trên serverless**.

---

## Những điều luôn đúng

Bảng bất biến — nếu một trong các dòng này sai, hệ thống đang có lỗi:

| # | Bất biến | Được bảo đảm bởi |
|---|---|---|
| 1 | Client **không bao giờ** nhận `is_correct`, `correct_answer`, `pair_key`, hay phân biệt `token`/`distractor` | `toClientExercise()` |
| 2 | Mọi việc chấm bài diễn ra ở server | `/answer` không nhận kết quả chấm từ client |
| 3 | Một phiên chỉ cộng XP **đúng một lần** | `FOR UPDATE` + kiểm tra `state` trong `sp_complete_lesson` |
| 4 | Một `idempotencyKey` chỉ tạo **một** phiên | `UNIQUE` trên `lesson_sessions.idempotency_key` |
| 5 | Cây bài học luôn có **đúng một** node `active` | `buildLearningPath()` suy ra khi đọc |
| 6 | Không vào được bài chưa mở khoá, dù gọi thẳng API | `assertLessonUnlocked()` |
| 7 | Không trả lời được câu ngoài phạm vi phiên | `assertExerciseBelongsToSession()` |
| 8 | Bài luyện tập không bao giờ trừ tim | `session.mode !== "practice"` trong `/answer` |
| 9 | "Hôm nay" luôn theo múi giờ người học, không phải UTC | `localDate(user.timezone)` |
| 10 | Học viên không gọi được API quản trị | `requireEditor()` trong từng route |
| 11 | Không xoá được nội dung đang có người học | Kiểm tra `user_lesson_progress` trước khi xoá |
| 12 | Ảnh tải lên luôn là ảnh thật, tên do server đặt | `readImageMeta()` + tên từ SHA-256 |

Bất biến 1–9 được kiểm bằng `npm run smoke` (66 điểm), 10–11 bằng `npm run smoke:admin` (56 điểm), 12 bằng `npm run smoke:upload` (37 điểm). Tính toàn vẹn nội dung kiểm bằng `npm run check:content`.

---

## Một sai lệch đã biết

**Cấp độ được tính trên XP bị cộng hai lần.** Trong `sp_complete_lesson`:

```sql
SET total_xp = total_xp + v_xp,          -- total_xp giờ đã là (cũ + v_xp)
    ...
    level    = GREATEST(level, FLOOR(SQRT((total_xp + v_xp) / 50)) + 1),
```

MySQL đánh giá các vế `SET` từ trái sang phải, và vế sau **nhìn thấy giá trị đã cập nhật**. Đúng cơ chế mà dòng `today_xp` dựa vào (mục 8) thì ở đây lại phản tác dụng: `total_xp` tại dòng `level` đã được cộng rồi, nên `+ v_xp` một lần nữa là cộng đôi.

Kiểm chứng bằng thực nghiệm — đặt `total_xp = 430` rồi hoàn thành một bài 15 XP:

```
total_xp: 430 → 445
Level đúng            FLOOR(SQRT(445/50))+1 = 3
Level nếu cộng đôi    FLOOR(SQRT(460/50))+1 = 4
Level thực tế trong database                = 4   ← sai
```

**Ảnh hưởng:** người học lên cấp sớm hơn mốc thật, và vì dùng `GREATEST` nên cấp đã lên thì không tụt lại. XP hiển thị, mục tiêu ngày và streak **không** bị ảnh hưởng — chỉ con số cấp bị lệch.

**Cách sửa:** đọc `total_xp` vào biến cục bộ ở câu `SELECT ... FOR UPDATE` sẵn có phía trên (chỗ đang lấy `last_activity_date`, `current_streak`) rồi tính `level` từ biến đó, để không phụ thuộc vào thứ tự vế `SET`. Sửa xong cần tính lại `level` cho các tài khoản hiện có.
