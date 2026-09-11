import { useCallback, useEffect, useState } from "react";
import { ApiClientError, api } from "@/lib/client/api";

export interface ApiData<T> {
  data: T | null;
  error: ApiClientError | null;
  loading: boolean;
  /** Gọi lại request — thay cho router.refresh() của Next.js. */
  reload: () => void;
}

/**
 * Tải dữ liệu từ một endpoint GET khi component mount hoặc khi `path` đổi.
 * `path` = null nghĩa là chưa đủ điều kiện để gọi (thiếu id...).
 *
 * Request cũ bị huỷ khi path đổi, nên kết quả về muộn của trang trước không
 * ghi đè lên trang hiện tại.
 */
export function useApiData<T>(path: string | null): ApiData<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [loading, setLoading] = useState(path != null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (path == null) return;
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- trạng thái tải đi cùng request
    setLoading(true);
    api<T>(path, { signal: controller.signal })
      .then((result) => {
        setData(result);
        setError(null);
      })
      .catch((e: unknown) => {
        if (controller.signal.aborted) return;
        setError(e instanceof ApiClientError ? e : new ApiClientError(0, "NETWORK", "Không kết nối được máy chủ"));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [path, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, error, loading, reload };
}
