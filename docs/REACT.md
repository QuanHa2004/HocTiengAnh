# Kiến thức React trong dự án

Tài liệu này tổng hợp các kiến thức React cơ bản được dùng trong `frontend/`, mỗi mục kèm đoạn code **lấy từ chính dự án** (đã rút gọn) và đường dẫn file để mở ra đọc.

Stack: React 19 + TypeScript + Vite + React Router 7 + Tailwind 4.

## Mục lục

| # | Chủ đề | File tiêu biểu |
|---|---|---|
| 1 | [Component và props](#1-component-và-props) | `components/lesson/exercises/WordBank.tsx` |
| 2 | [State với `useState`](#2-state-với-usestate) | `WordBank.tsx`, `AuthForm.tsx`, `LessonRunner.tsx` |
| 3 | [Render có điều kiện, danh sách và `key`](#3-render-có-điều-kiện-danh-sách-và-key) | `LessonRunner.tsx`, `layouts/AppShell.tsx` |
| 4 | [Side effect với `useEffect`](#4-side-effect-với-useeffect) | `lib/useApiData.ts` |
| 5 | [`useRef`](#5-useref) | `LessonRunner.tsx`, `components/admin/MediaPicker.tsx` |
| 6 | [Context](#6-context--dữ-liệu-dùng-chung) | `lib/session.tsx` |
| 7 | [`useMemo` và `useCallback`](#7-usememo-và-usecallback) | `session.tsx`, `AppShell.tsx` |
| 8 | [Custom hook](#8-custom-hook) | `lib/useApiData.ts` |
| 9 | [React Router 7](#9-react-router-7) | `App.tsx`, `layouts/RequireAuth.tsx` |
| 10 | [Gọi API và xử lý lỗi](#10-gọi-api-và-xử-lý-lỗi) | `lib/client/api.ts` |
| 11 | [TypeScript với React](#11-typescript-với-react) | `types/api.ts` |
| 12 | [Công cụ](#12-công-cụ-vite-tailwind-eslint) | `vite.config.ts` |

Mọi đường dẫn bên dưới tính từ `frontend/src/`.

---

## 1. Component và props

**Component** là một hàm trả về JSX. **Props** là tham số của hàm đó, được khai báo kiểu bằng TypeScript.

```tsx
// components/lesson/exercises/WordBank.tsx
export function WordBank({
  exercise,
  disabled,
  onChange,
}: {
  exercise: WordBankExercise;
  disabled: boolean;
  onChange: (answer: ClientAnswer | null) => void;
}) {
  // ...
}
```

**Dữ liệu chảy một chiều**: cha truyền dữ liệu xuống con qua props; con muốn báo gì lên cha thì gọi **hàm callback** cha truyền xuống (`onChange`).

```tsx
// Cha — LessonRunner.tsx
<WordBank exercise={current} disabled={feedback !== null} onChange={handleAnswerChange} />

// Con — WordBank.tsx
onChange(next.length > 0 ? { optionIds: next.map((c) => c.id) } : null);
```

Điểm khởi đầu của ứng dụng:

```tsx
// main.tsx
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

> `StrictMode` ở chế độ dev cố ý render và chạy effect **hai lần** để lộ ra các lỗi side effect. Xem mục 5 để biết dự án xử lý chuyện này thế nào.

---

## 2. State với `useState`

State là dữ liệu "sống" của component: đổi state → React render lại.

### Form có kiểm soát (controlled form)

Giá trị ô nhập nằm trong state, ô nhập chỉ hiển thị lại state đó.

```tsx
// components/AuthForm.tsx
const [identifier, setIdentifier] = useState("");
const [password, setPassword] = useState("");
const [pending, setPending] = useState(false);
const [error, setError] = useState<string | null>(null);

async function submit(event: FormEvent) {
  event.preventDefault();          // chặn trình duyệt tải lại trang
  setError(null);
  setPending(true);
  // ... gọi API
}

<input value={identifier} onChange={(e) => setIdentifier(e.target.value)} />
```

### Không sửa trực tiếp mảng/object trong state

Luôn tạo **mảng mới** — React so sánh tham chiếu, `push` vào mảng cũ sẽ không làm giao diện cập nhật.

```tsx
// WordBank.tsx
const [placed, setPlaced] = useState<Chip[]>([]);

update([...placed, chip]);                          // thêm
update(placed.filter((_, i) => i !== index));       // bớt
```

### Giá trị suy ra thì không lưu thành state

Cái gì tính được từ state/props thì tính lại mỗi lần render, không tạo state thứ hai phải đồng bộ.

```tsx
// WordBank.tsx
const placedIds = new Set(placed.map((c) => c.id));
const bank = exercise.chips.filter((c) => !placedIds.has(c.id));
```

### Một biến trạng thái thay cho nhiều cờ boolean

Thay vì `isLoading`, `isError`, `isDone`... (dễ rơi vào tổ hợp vô lý như vừa loading vừa done), dùng một union type:

```tsx
// components/lesson/LessonRunner.tsx
type Phase = "loading" | "playing" | "done" | "outOfHearts" | "error";
const [phase, setPhase] = useState<Phase>("loading");
```

### Cập nhật dựa trên giá trị cũ

Dùng dạng hàm `set(prev => ...)` khi giá trị mới phụ thuộc giá trị cũ:

```tsx
// lib/useApiData.ts
const reload = useCallback(() => setVersion((v) => v + 1), []);
```

---

## 3. Render có điều kiện, danh sách và `key`

### Điều kiện

```tsx
// LessonRunner.tsx
{confirmExit && ( <div>...hộp xác nhận thoát...</div> )}

{current.type === "word_bank" && <WordBank ... />}
{current.type === "matching_pairs" && <MatchingPairs ... />}

// AppShell.tsx — toán tử ba ngôi
{stats ? <TopBar stats={stats} /> : <div className="h-[58px]" />}
```

Hoặc `return` sớm cho cả màn hình:

```tsx
if (phase === "done" && result) {
  return <LessonComplete ... />;
}
```

### Danh sách

```tsx
// WordBank.tsx
{placed.map((chip, index) => (
  <button key={chip.id} onClick={() => update(placed.filter((_, i) => i !== index))}>
    {chip.label}
  </button>
))}
```

`key` nên là **id ổn định từ dữ liệu**, không phải index — nếu dùng index, xoá một phần tử ở giữa sẽ khiến React gán nhầm state cho phần tử khác.

### Mẹo: đổi `key` để reset component

Khi `key` đổi, React **huỷ component cũ và tạo mới hoàn toàn** — mọi state bên trong trở về ban đầu. Dự án dùng mẹo này hai lần:

```tsx
// LessonRunner.tsx — sang câu mới thì các thẻ đã chọn của câu cũ tự mất
<WordBank key={current.id} ... />

// AppShell.tsx — server trả mốc hồi tim mới thì bộ đếm ngược khởi động lại
<TopBar key={stats.hearts.nextHeartAt ?? "full"} stats={stats} />
```

Không cần viết `useEffect` để "reset state khi prop đổi".

---

## 4. Side effect với `useEffect`

Effect dùng cho việc **đồng bộ với thứ bên ngoài React**: gọi API, timer, sự kiện trình duyệt...

```tsx
// lib/useApiData.ts
useEffect(() => {
  if (path == null) return;
  const controller = new AbortController();
  setLoading(true);
  api<T>(path, { signal: controller.signal })
    .then((result) => { setData(result); setError(null); })
    .catch((e) => { if (controller.signal.aborted) return; setError(...); })
    .finally(() => { if (!controller.signal.aborted) setLoading(false); });

  return () => controller.abort();   // cleanup
}, [path, version]);                 // dependency array
```

Ba ý cần nắm:

| Khái niệm | Trong ví dụ |
|---|---|
| **Dependency array** — effect chạy lại khi một phần tử trong mảng đổi | `[path, version]` |
| **Cleanup** — hàm trả về chạy trước lần chạy kế tiếp và khi unmount | `controller.abort()` huỷ request cũ, kết quả về muộn không ghi đè trang mới |
| **Kích hoạt lại thủ công** — thêm một biến đếm vào dependency | `reload()` tăng `version` |

`AppShell.tsx` dùng `[pathname, version]` để nạp lại chỉ số tim/XP **mỗi lần chuyển trang**.

---

## 5. `useRef`

`useRef` giữ một giá trị **qua các lần render mà không gây render lại**.

### Giữ cờ

```tsx
// LessonRunner.tsx
// React 18+ ở chế độ dev gọi effect hai lần; cờ này chặn việc mở hai phiên.
const started = useRef(false);

useEffect(() => {
  if (started.current) return;
  started.current = true;
  // ... POST mở phiên học
}, [startPath, startBody]);
```

### Tham chiếu phần tử DOM

```tsx
// components/admin/MediaPicker.tsx
const inputRef = useRef<HTMLInputElement>(null);

<input ref={inputRef} type="file" className="hidden" ... />
<button onClick={() => inputRef.current?.click()}>Tải ảnh lên</button>
```

Ô chọn file mặc định xấu nên bị ẩn; nút đẹp bấm hộ nó qua ref.

---

## 6. Context — dữ liệu dùng chung

Context tránh việc truyền props qua nhiều tầng ("prop drilling"). Dự án dùng nó cho **người đang đăng nhập**.

```tsx
// lib/session.tsx
interface SessionValue {
  /** undefined = đang hỏi server; null = chưa đăng nhập. */
  user: AuthUser | null | undefined;
  refresh: () => Promise<AuthUser | null>;
  setUser: (user: AuthUser | null) => void;
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null | undefined>(undefined);
  const refresh = useCallback(async () => { /* GET /api/auth/me */ }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const value = useMemo(() => ({ user, refresh, setUser }), [user, refresh]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession phai nam trong SessionProvider");
  return value;
}
```

```tsx
// App.tsx — bọc toàn bộ ứng dụng
<SessionProvider>
  <RouterProvider router={router} />
</SessionProvider>
```

Điểm đáng học:

- **Ba trạng thái** `undefined / null / object` phân biệt "chưa biết" với "chưa đăng nhập" — nếu gộp làm một, người đã đăng nhập sẽ bị đá về `/login` trong tích tắc lúc trang vừa tải.
- **Hook bọc `useContext`** kèm báo lỗi — dùng sai chỗ thì biết ngay thay vì nhận `null` âm thầm.
- `AppShell.tsx` có Context thứ hai (`ShellContext`) cho chỉ số header.

---

## 7. `useMemo` và `useCallback`

| Hook | Ghi nhớ | Dùng khi |
|---|---|---|
| `useMemo(() => value, deps)` | một **giá trị** | object truyền vào Context, phép tính nặng |
| `useCallback(fn, deps)` | một **hàm** | hàm truyền cho con, hàm nằm trong dependency của effect |

```tsx
// session.tsx — nếu không useMemo, mỗi lần render Provider tạo object mới
// → mọi component dùng useSession() render lại dù user không đổi
const value = useMemo(() => ({ user, refresh, setUser }), [user, refresh]);

// refresh nằm trong dependency của useEffect; không useCallback thì
// mỗi lần render là một hàm mới → effect chạy lặp vô hạn
const refresh = useCallback(async () => { ... }, []);
useEffect(() => { void refresh(); }, [refresh]);

// LessonRunner.tsx — truyền xuống 4 component câu hỏi
const handleAnswerChange = useCallback((value: ClientAnswer | null) => {
  setAnswer(value);
}, []);
```

> Không cần bọc mọi thứ. Chỉ dùng khi **tham chiếu ổn định** có ý nghĩa (Context, dependency, props cho component con).

---

## 8. Custom hook

Custom hook là hàm tên bắt đầu bằng `use`, bên trong gọi các hook khác — cách **tái sử dụng logic có state**.

```tsx
// lib/useApiData.ts
export interface ApiData<T> {
  data: T | null;
  error: ApiClientError | null;
  loading: boolean;
  reload: () => void;
}

export function useApiData<T>(path: string | null): ApiData<T> { ... }
```

Dùng ở trang:

```tsx
// pages/admin/AdminCoursePage.tsx
const courseId = Number(useParams().courseId);
const { data, error } = useApiData<CourseTreeData>(
  Number.isInteger(courseId) && courseId > 0 ? `/api/admin/courses/${courseId}` : null,
);

if (error || !(courseId > 0)) return <PageError message={error?.message ?? "Khoá học không tồn tại"} ... />;
if (!data) return <PageLoader />;
```

`path = null` nghĩa là "chưa đủ điều kiện để gọi" — cách đơn giản để gọi API có điều kiện mà vẫn tuân thủ quy tắc **hook không được nằm trong `if`**.

Nó còn cho phép **request phụ thuộc nhau**: request thứ hai chờ tới khi có kết quả của request thứ nhất.

```tsx
// pages/admin/AdminLessonPage.tsx
const detail = useApiData<LessonDetailResponse>(lessonId > 0 ? `/api/admin/lessons/${lessonId}` : null);
const courseId = detail.data?.lesson.courseId;
const bank = useApiData<ExerciseListResponse>(courseId ? `/api/admin/exercises?courseId=${courseId}&activeOnly=1` : null);
```

Các custom hook khác trong dự án: `useSession`, `useCurrentUser` (`lib/session.tsx`).

---

## 9. React Router 7

### Khai báo route

```tsx
// App.tsx
const router = createBrowserRouter([
  { index: true, element: <HomeRedirect /> },
  {
    element: <AuthLayout />,
    children: [
      { path: "login", element: <LoginPage /> },
      { path: "register", element: <RegisterPage /> },
    ],
  },
  {
    element: <RequireAuth />,               // chặn chưa đăng nhập
    children: [
      {
        element: <AppShell />,              // khung có thanh điều hướng
        children: [
          { path: "learn", element: <LearnPage /> },
          { path: "courses", element: <CoursesPage /> },
          { path: "profile", element: <ProfilePage /> },
        ],
      },
      { path: "lesson/:lessonId", element: <LessonPage /> },   // tham số động
      { path: "admin", element: <AdminLayout />, children: [ ... ] },
    ],
  },
  { path: "*", element: <NotFoundPage /> },  // 404
]);
```

- **Layout route**: route không có `path`, chỉ có `element` — dùng để bọc giao diện hoặc kiểm tra quyền cho cả nhóm route con.
- **`<Outlet />`**: chỗ route con được hiển thị bên trong layout.

### Route bảo vệ

```tsx
// layouts/RequireAuth.tsx
export function RequireAuth() {
  const { user } = useSession();
  const location = useLocation();

  if (user === undefined) return <PageLoader fullScreen />;
  if (user === null) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}
```

> Chặn ở giao diện **chỉ là trải nghiệm**. Quyền thật nằm ở backend (Spring Security trả 401/403).

### Các hook của router

| Hook | Dùng để | Ví dụ |
|---|---|---|
| `useParams()` | đọc tham số trên URL | `Number(useParams().courseId)` — `pages/admin/AdminCoursePage.tsx` |
| `useNavigate()` | chuyển trang bằng code | `navigate("/learn")` sau khi đăng nhập — `AuthForm.tsx` |
| `useLocation()` | biết đường dẫn hiện tại | tô sáng mục menu — `components/app/NavRail.tsx` |
| `useSearchParams()` | đọc/ghi query `?q=...` | bộ lọc kho câu hỏi — `pages/admin/ExerciseBankPage.tsx` |

```tsx
// ExerciseBankPage.tsx — bộ lọc nằm trên URL nên F5 hay gửi link vẫn giữ nguyên
const [params, setParams] = useSearchParams();
const q = params.get("q") ?? "";
setParams(search.trim() ? { q: search.trim() } : {});
```

---

## 10. Gọi API và xử lý lỗi

Một hàm bọc `fetch` dùng chung cho cả ứng dụng:

```tsx
// lib/client/api.ts
export class ApiClientError extends Error {
  constructor(readonly status: number, readonly code: string, message: string, readonly details?: unknown) {
    super(message);
  }
}

export async function api<T>(
  path: string,
  init?: { method?: string; body?: unknown; signal?: AbortSignal },
): Promise<T> {
  const method = init?.method ?? "GET";
  const response = await fetch(path, {
    method,
    headers: { "content-type": "application/json", ...(method === "GET" ? {} : csrfHeaders()) },
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
    signal: init?.signal,
  });
  // ... parse JSON, !response.ok thì throw ApiClientError
}
```

Component bắt lỗi theo **mã lỗi**, không so chuỗi thông báo:

```tsx
// LessonRunner.tsx
} catch (error) {
  if (error instanceof ApiClientError && error.code === "NO_HEARTS") {
    setPhase("outOfHearts");
    return;
  }
  setErrorMessage(error instanceof ApiClientError ? error.message : "Không kết nối được máy chủ");
  setPhase("error");
}
```

Mẫu chung khi gửi form/bấm nút: `setPending(true)` → `try { await api(...) } catch { setError(...) } finally { setPending(false) }`, và nút bị `disabled={pending}` để không gửi hai lần.

---

## 11. TypeScript với React

### Discriminated union

Bốn dạng câu hỏi có dữ liệu khác nhau, phân biệt bằng trường `type`:

```ts
// types/api.ts
export type ClientExercise =
  | (ExerciseBase & { type: "word_bank"; chips: Chip[] })
  | (ExerciseBase & { type: "matching_pairs"; left: Chip[]; right: Chip[] })
  | (ExerciseBase & { type: "picture_selection"; choices: Choice[] })
  | (ExerciseBase & { type: "fill_blank"; choices: Choice[]; blankIndex: number });
```

Sau khi kiểm tra `current.type === "word_bank"`, TypeScript **tự thu hẹp kiểu** và biết `current.chips` tồn tại.

Lấy riêng kiểu một nhánh:

```ts
// WordBank.tsx
type WordBankExercise = Extract<ClientExercise, { type: "word_bank" }>;
```

### Kiểu thường gặp

| Kiểu | Dùng cho |
|---|---|
| `ReactNode` | prop `children` |
| `FormEvent` | sự kiện submit form |
| `useState<T>()` | state có thể `null` / nhiều kiểu: `useState<string \| null>(null)` |
| `useRef<HTMLInputElement>(null)` | ref tới phần tử DOM |
| Generic `<T>` | `api<T>()`, `useApiData<T>()` trả đúng kiểu dữ liệu |

---

## 12. Công cụ: Vite, Tailwind, ESLint

```ts
// vite.config.ts
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },  // import "@/lib/..."
  },
  server: {
    port: 5173,
    proxy: { "/api": backend, "/media/upload": backend },  // chuyển API sang Spring Boot
  },
});
```

- **Proxy**: trình duyệt chỉ thấy một origin (`localhost:5173`) nên cookie phiên và CSRF chạy như môi trường thật, không cần bật CORS.
- **Tailwind 4**: style viết thẳng trong `className`; màu và token định nghĩa trong `index.css`.
- **ESLint + `eslint-plugin-react-hooks`**: bắt lỗi quy tắc hook (gọi hook trong `if`, thiếu dependency...).

Lệnh kiểm tra: `npm run typecheck && npm run lint`.

---

## Lộ trình đọc code gợi ý

1. `components/lesson/exercises/WordBank.tsx` — props, state, danh sách
2. `components/AuthForm.tsx` — form, gọi API, điều hướng
3. `lib/useApiData.ts` — effect, cleanup, custom hook
4. `lib/session.tsx` — Context, `useMemo`, `useCallback`
5. `App.tsx` + `layouts/RequireAuth.tsx` + `layouts/AppShell.tsx` — router, layout, `Outlet`
6. `components/lesson/LessonRunner.tsx` — tổng hợp tất cả (~400 dòng)

## Chưa dùng trong dự án — nên học tiếp

| Chủ đề | Khi nào cần |
|---|---|
| `useReducer` | state phức tạp nhiều bước chuyển — `LessonRunner` với 14 `useState` là ứng viên tốt để thử refactor |
| `lazy` + `Suspense` | tách code theo route, ví dụ chỉ tải khu `/admin` khi cần |
| `useTransition`, `useOptimistic`, `useActionState` | các hook mới của React 18/19 cho cập nhật không chặn giao diện và form |
| TanStack Query (React Query) | cache dữ liệu server, thay cho `useApiData` tự viết |
| Testing (Vitest + React Testing Library) | dự án hiện chưa có test cho frontend |
