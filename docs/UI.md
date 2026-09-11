# Giao diện

React 19 + Vite + React Router + Tailwind 4, mã nguồn ở `frontend/`. Dữ liệu lấy từ API Spring Boot qua proxy của Vite.

```bash
cd frontend
npm install
npm run dev     # http://localhost:5173 — /api và /media/upload chuyển sang backend :8080
```

Tài khoản dùng thử có sẵn: **demo / demo12345**

---

## 1. Hệ màu

Toàn bộ màu nằm trong `frontend/src/index.css`, khai báo một lần ở `:root` và ghi đè cho nền tối. Không có mã hex nào rải rác trong component — mọi chỗ đều gọi qua token (`bg-surface`, `text-ink`, `border-line`…).

Bốn nguyên tắc chọn màu để nhìn lâu không mỏi:

| Nguyên tắc | Thực hiện |
|---|---|
| Không dùng trắng tinh làm nền | `--canvas: #f7f9fb` — hơi ngả xanh, giảm chói |
| Không dùng đen tuyền làm chữ | `--ink: #2e3d47` — xám xanh đậm, tương phản dịu hơn |
| Xanh lá bớt neon so với Duolingo gốc | `#56c02b` thay vì `#58cc02` |
| Nền phản hồi dùng màu nhạt, không dùng màu đậm | sai → `--danger-soft`, không phải đỏ nguyên bản tràn màn hình |

Bảng màu ngữ nghĩa: `primary` (xanh lá — hành động chính, đúng), `info` (xanh dương — hành động phụ, đang chọn), `danger` (đỏ — tim, sai), `streak` (cam), `xp` (vàng), `locked` (xám).

**Nền tối tự động** theo `prefers-color-scheme`, không cần nút bật/tắt: cùng bộ token, chỉ đổi giá trị. Bảng `user_settings` đã có cột `theme` cho nút chuyển thủ công sau này.

Ngoài ra: `prefers-reduced-motion` được tôn trọng (tắt hết animation), viền focus rõ cho người dùng bàn phím, và font **Nunito** với subset `vietnamese` để dấu tiếng Việt không rơi về font hệ thống.

---

## 2. Các trang

| Đường dẫn | Nội dung |
|---|---|
| `/` | Chuyển hướng: đã đăng nhập → `/learn`, chưa → `/login` |
| `/login`, `/register` | Form trong thẻ bo tròn, linh vật cú, hai mảng màu mờ làm nền |
| `/learn` | Dải mục tiêu + cây bài học zigzag |
| `/lesson/[id]` | Màn làm bài toàn màn hình |
| `/practice` | Bài luyện tập hồi tim (dùng lại bộ điều phối của bài học) |
| `/courses` | Chọn khoá học, có thanh tiến độ từng khoá |
| `/profile` | Thống kê, chọn mục tiêu ngày, hoạt động gần đây |

**Điều hướng** (`NavRail`): màn hình lớn là cột dọc cố định bên trái; màn hình nhỏ là thanh tab dưới đáy, trong tầm ngón tay cái. Cùng một danh sách link, hai cách hiển thị.

**Màn làm bài nằm NGOÀI khung `(app)`** nên không có thanh điều hướng — đang học thì không nên có gì để bấm ra ngoài.

---

## 3. Cây bài học `/learn`

- Node lệch ngang theo chu kỳ 8 bước (`[0, 44, 68, 44, 0, -44, -68, -44]`) tạo đường zigzag mềm.
- Node có viền đáy dày 6px làm bóng; bấm thì tụt xuống và bóng biến mất.
- Ba trạng thái: **đã xong** (dấu tích, xanh lá) · **đang mở** (ngôi sao + bong bóng "BẮT ĐẦU" nảy + vòng sáng) · **bị khoá** (ổ khoá, xám, `disabled`). Bài kiểm tra phần dùng màu vàng và icon cúp.
- Bấm node mở popup xác nhận thay vì nhảy thẳng vào bài: tránh vào nhầm khi lỡ chạm trên điện thoại.
- Banner mỗi phần lấy màu từ cột `units.color_hex` — biên tập viên đổi màu trong DB là giao diện đổi theo.

Dải phía trên gồm ba thẻ: vòng tròn tiến độ mục tiêu ngày, chuỗi ngày học, và lối vào luyện tập. **Khi hết tim, thẻ luyện tập chuyển sang đỏ và đổi chữ thành "Hồi tim ngay"** — đó là lối thoát duy nhất nên nó phải nổi bật đúng lúc người học cần.

---

## 4. Màn làm bài

Bố cục ba tầng: thanh tiến độ dính trên đỉnh (nút ✕ + progress bar + số tim) → khu vực câu hỏi → thanh phản hồi dính đáy.

**Thanh phản hồi** có ba trạng thái: nút "Kiểm tra" xám khi chưa chọn → sáng xanh khi đã chọn → sau khi kiểm tra thì cả khung đổi màu, hiện đáp án đúng và giải thích, nút thành "Tiếp tục".

**Âm thanh tổng hợp bằng Web Audio API** (`src/lib/client/sound.ts`) — không có file mp3 nào. Tiếng đúng là hai nốt sine đi lên, tiếng sai là hai nốt trầm đi xuống, hoàn thành bài là bốn nốt. Tự sinh thì không tốn request, không có độ trễ tải.

**Phát âm bằng Web Speech API** — nút loa đọc từ tiếng Anh bằng giọng có sẵn của trình duyệt. Không cần thu âm, và đọc được bất kỳ từ nào thêm vào sau này.

### Bốn dạng bài

| Dạng | Tương tác |
|---|---|
| **Xếp từ** | Bấm thẻ ở kho để đưa lên dòng trả lời, bấm thẻ trên dòng để trả về. Không dùng kéo–thả: chạm chính xác hơn trên điện thoại và dùng được bằng bàn phím. Ô trống của thẻ đã dùng vẫn giữ chỗ nên bố cục không nhảy. |
| **Nối cặp** | Bấm ô trái rồi ô phải để tạo cặp; cả hai đổi màu và mang chung số thứ tự. Bấm lại để tháo. |
| **Chọn ảnh** | Lưới 2 cột (điện thoại) / 4 cột (màn rộng), ảnh SVG thật trong `public/media/img/vocab/`. |
| **Điền từ** | Chỗ trống trong câu được thay bằng chính từ đang chọn, để đọc được cả câu hoàn chỉnh trước khi kiểm tra. |

> **Nối cặp không báo đúng/sai từng cặp ngay như Duolingo.** Làm vậy đòi hỏi client biết đáp án, mà payload gửi xuống đã bỏ `pair_key` đi rồi. Cả bảng được chấm một lần khi bấm "Kiểm tra" — đây là đánh đổi có chủ đích giữa cảm giác tức thì và việc không rò rỉ đáp án.

### Vòng lặp làm bài

Câu trả lời **sai được đẩy xuống cuối hàng đợi** để làm lại. Bài chỉ kết thúc khi mọi câu đều đã đúng ít nhất một lần — khớp đúng với ràng buộc mà `/api/sessions/:id/complete` kiểm tra ở server.

Hết tim giữa chừng → server đánh dấu phiên `failed`, giao diện chuyển sang màn hình "Bạn đã hết tim" với lối đi thẳng sang luyện tập.

---

## 5. Hai chi tiết React đáng lưu ý

**Dọn trạng thái bằng `key`, không bằng `useEffect`.** Khi sang câu mới, các component bài tập được React dựng lại nhờ `key={current.id}` thay vì tự reset trong effect. ESLint (`eslint-plugin-react-hooks`) chặn pattern `setState` trong effect body, và đây là cách đúng: không có render thừa, không có nhấp nháy một frame với trạng thái cũ.

Cùng lý do, đáp án được báo lên component cha **ngay trong handler bấm** chứ không qua effect theo dõi state.

**Bộ đếm ngược hồi tim không polling.** Server trả về `secondsToNextHeart` đã tính sẵn; client chỉ đếm lùi bằng `setInterval` và tự dừng khi đủ tim. `TopBar` mang `key` theo mốc hồi tim nên khi server trả số mới thì component được dựng lại với giá trị đúng.

---

## 6. Khu quản trị `/admin`

**Khung riêng, không dùng lại khung học viên.** Người học bấm nút to, mỗi màn một việc; người soạn bài nhập liệu dày đặc và cần nhìn nhiều thứ cùng lúc. Ép chung một bộ component sẽ làm hỏng cả hai. Nhưng vẫn dùng chung **hệ màu** ở mục 1 để không lạc quẻ.

**Chặn quyền ở `frontend/src/layouts/AdminLayout.tsx`.** Route `/admin` của React Router bọc mọi trang con, nên kiểm tra một lần là che được cả khu. Học viên bị đưa về `/learn` chứ không thấy trang báo lỗi — với họ, khu quản trị đơn giản là không tồn tại.

Đây **chỉ là lớp cho trải nghiệm**. Backend chặn tập trung ở `SecurityConfig` — `/api/admin/**` chỉ cho editor/admin: giấu nút bấm không phải là phân quyền, người dùng vẫn gọi thẳng API được.

**Link "Soạn bài" chỉ thêm vào cột dọc ở desktop**, không thêm vào thanh tab dưới đáy — thanh đó chỉ vừa 4 mục trên màn hình hẹp, và người soạn thực sự ngồi làm việc trên máy tính.

### Ba lựa chọn giao diện đáng nói

**Sửa tại chỗ, không có màn hình riêng cho từng cấp.** Bấm vào tên chặng/phần/bài là sửa được ngay. Chuyển giữa chế độ xem và chế độ sửa bằng `key` chứ không bằng effect — thoát chế độ sửa thì input bị gỡ hẳn nên không cần đặt lại giá trị nháp, tránh kiểu `setState` trong effect mà React Compiler cảnh báo.

**Nạp lại cả cây sau mỗi thao tác ghi.** Nghe lãng phí, nhưng server còn tính lại nhiều thứ client không thấy: `position` của node mới, `units.lesson_count`, `content_version`. Đoán những giá trị đó ở client là con đường ngắn nhất tới giao diện hiển thị sai lệch so với database.

**Form hỏi theo cách người soạn nghĩ.** Với câu xếp câu, người soạn gõ nguyên câu `I am a student`; server mới tách thành 4 hàng `exercise_options` đúng thứ tự. Bắt họ tự nhập từng thẻ kèm `role` và `position` thì chỉ cần một ô sai là câu hỏi không thể trả lời đúng — mà lỗi đó chỉ lộ ra khi có học viên kẹt giữa bài.

### Chọn ảnh cho câu "chọn hình"

Mỗi ô lựa chọn là một nút hình vuông hiện ảnh đang chọn; bấm vào mở hộp thoại có lưới ảnh, ô tìm kiếm và nút **Tải ảnh lên**.

**Danh sách ảnh do `ExerciseEditor` giữ, không phải mỗi ô giữ một bản.** Một câu hỏi có tới 4 ô ảnh, mà ảnh vừa tải lên cho ô này thường được dùng lại ngay cho ô khác — nếu mỗi ô giữ danh sách riêng thì ảnh mới chỉ hiện ở đúng một chỗ.

Hai chi tiết nhỏ nhưng hay bị bỏ sót:

- **Xoá `input.value` sau khi chọn file.** Không xoá thì chọn lại đúng file vừa rồi sẽ không kích hoạt `onChange` — người dùng sửa lỗi xong tải lại thấy giao diện im lặng.
- **Chú thích ảnh mặc định** lấy theo nhãn của lựa chọn đang soạn, không có thì lấy tên file. Để trống hẳn sẽ tạo ra một ảnh không có mô tả cho trình đọc màn hình.

Upload gọi `fetch` trực tiếp chứ không qua `api()`: helper đó đặt cứng `content-type: application/json`, còn `multipart/form-data` cần trình duyệt tự sinh header kèm `boundary`. Vẫn phải gửi header CSRF bằng `csrfHeaders()`.

---

### Cảnh báo hiện ngay trên giao diện

Ba trạng thái làm hỏng trải nghiệm học nhưng database vẫn cho phép, nên phải nhìn thấy được:

- bài **chưa có câu hỏi nào** — chữ đỏ, và nút "Xuất bản" bị khoá
- câu hỏi **chưa gắn vào bài nào** — chữ cam ở kho câu hỏi và trang chủ quản trị
- câu hỏi **đang dùng ở nhiều bài** — nhắc rõ sửa ở đây sẽ đổi nội dung tất cả những bài đó

Nút xoá luôn hai bước (bấm lần nữa để xác nhận) và tách khỏi nút lưu — hai hành động có hậu quả trái ngược thì không đặt cạnh nhau.

---

## 7. Cấu trúc

```
frontend/src/
  main.tsx                    font Nunito (@fontsource, có subset tiếng Việt) + index.css
  App.tsx                     bản đồ đường dẫn (React Router)
  layouts/
    AuthLayout.tsx            login, register — chặn nếu đã đăng nhập
    RequireAuth.tsx           chặn trang cần đăng nhập
    AppShell.tsx              learn, courses, profile — NavRail + TopBar, nạp lại chỉ số mỗi lần chuyển trang
    AdminLayout.tsx           khu /admin, chỉ editor/admin
  pages/                      LearnPage, CoursesPage, ProfilePage, LessonPage, PracticePage, admin/...
  components/
    Icons.tsx                 12 icon SVG inline, đổi màu theo currentColor
    Mascot.tsx                linh vật cú, 4 biểu cảm dùng chung một thân
    PageState.tsx             màn chờ / màn lỗi dùng chung
    ui/Button.tsx             nút 3D, 5 biến thể
    app/NavRail.tsx, TopBar.tsx
    learn/GoalStrip.tsx, LearnPath.tsx
    lesson/LessonRunner.tsx   bộ điều phối buổi học
    lesson/FeedbackFooter.tsx, LessonComplete.tsx, SpeakButton.tsx
    lesson/exercises/         WordBank, MatchingPairs, PictureSelection, FillBlank
    admin/ui.tsx              Field, TextInput, Card, StatusPill, DangerButton
    admin/CourseTree.tsx      cây chặng/phần/bài, sửa tại chỗ
    admin/ExerciseEditor.tsx  form soạn bài cho cả 4 dạng
    admin/LessonExercises.tsx chọn và sắp thứ tự câu hỏi trong bài
    admin/MediaPicker.tsx     lưới ảnh + tải ảnh lên, dùng trong câu chọn hình
    admin/CourseCreator.tsx, ExerciseDangerZone.tsx
  lib/
    client/api.ts             fetch + CSRF header + ApiClientError (bắt lỗi theo `code`)
    client/sound.ts           Web Audio + Web Speech
    session.tsx               người đang đăng nhập (GET /api/auth/me), dùng chung toàn app
    shell.tsx                 chỉ số header cho các trang trong AppShell
    useApiData.ts             tải dữ liệu một endpoint GET, có reload()
frontend/public/media/img/    37 ảnh SVG có sẵn
```

---

## 8. Việc còn lại

- **Nội dung học**: 3 khoá (A1, A2, B1), 6 chặng, 17 phần, 57 bài, 220 câu hỏi.
- **Ảnh minh hoạ**: 37 hình SVG tự vẽ trong `frontend/public/media/img/` (trái cây, đồ ăn, số đếm, màu sắc, thời tiết, phương tiện, địa điểm, văn phòng). Chủ đề mới cần ảnh mới — vẽ thêm, hoặc tải lên qua giao diện quản trị.
- **Kéo thả để sắp thứ tự** — hiện dùng nút ↑ ↓, đủ dùng nhưng chậm khi bài dài.
- **Nút chuyển nền sáng/tối thủ công** — cột `user_settings.theme` và API `PATCH /api/me/settings` đã sẵn sàng, chỉ thiếu phần giao diện.
- **Rate limit** cho `/api/auth/login` và `/api/auth/register` trước khi lên production.
