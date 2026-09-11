import { createBrowserRouter, RouterProvider } from "react-router";
import { AdminLayout } from "@/layouts/AdminLayout";
import { AppShell } from "@/layouts/AppShell";
import { AuthLayout } from "@/layouts/AuthLayout";
import { RequireAuth } from "@/layouts/RequireAuth";
import { SessionProvider } from "@/lib/session";
import { AdminCoursePage } from "@/pages/admin/AdminCoursePage";
import { AdminHomePage } from "@/pages/admin/AdminHomePage";
import { AdminLessonPage } from "@/pages/admin/AdminLessonPage";
import { EditExercisePage } from "@/pages/admin/EditExercisePage";
import { ExerciseBankPage } from "@/pages/admin/ExerciseBankPage";
import { NewExercisePage } from "@/pages/admin/NewExercisePage";
import { CoursesPage } from "@/pages/CoursesPage";
import { HomeRedirect } from "@/pages/HomeRedirect";
import { LearnPage } from "@/pages/LearnPage";
import { LessonPage } from "@/pages/LessonPage";
import { LoginPage, RegisterPage } from "@/pages/AuthPages";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { PracticePage } from "@/pages/PracticePage";
import { ProfilePage } from "@/pages/ProfilePage";

/**
 * Bản đồ đường dẫn — thay cho cây thư mục app/ của Next.js.
 *
 * Các lớp bọc chỉ phục vụ trải nghiệm (đưa người chưa đăng nhập về /login, học
 * viên về /learn khi mở /admin). Quyền thật nằm ở Spring Security: mọi API dưới
 * /api/admin đều trả 403 cho học viên, dù giao diện có bị qua mặt.
 */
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
    element: <RequireAuth />,
    children: [
      {
        element: <AppShell />,
        children: [
          { path: "learn", element: <LearnPage /> },
          { path: "courses", element: <CoursesPage /> },
          { path: "profile", element: <ProfilePage /> },
        ],
      },
      // Màn làm bài nằm NGOÀI khung có thanh điều hướng: khi đang học thì không
      // nên có gì để bấm ra.
      { path: "lesson/:lessonId", element: <LessonPage /> },
      { path: "practice", element: <PracticePage /> },
      {
        path: "admin",
        element: <AdminLayout />,
        children: [
          { index: true, element: <AdminHomePage /> },
          { path: "courses/:courseId", element: <AdminCoursePage /> },
          { path: "courses/:courseId/exercises", element: <ExerciseBankPage /> },
          { path: "courses/:courseId/exercises/new", element: <NewExercisePage /> },
          { path: "exercises/:exerciseId", element: <EditExercisePage /> },
          { path: "lessons/:lessonId", element: <AdminLessonPage /> },
        ],
      },
    ],
  },
  { path: "*", element: <NotFoundPage /> },
]);

export function App() {
  return (
    <SessionProvider>
      <RouterProvider router={router} />
    </SessionProvider>
  );
}
