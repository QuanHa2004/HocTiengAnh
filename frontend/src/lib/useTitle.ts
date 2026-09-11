import { useEffect } from "react";

/** Tiêu đề tab — thay cho `export const metadata` của Next.js. */
export function useTitle(title: string) {
  useEffect(() => {
    document.title = title;
  }, [title]);
}
