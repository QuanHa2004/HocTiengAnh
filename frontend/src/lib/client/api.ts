export interface ApiFailure {
  code: string;
  message: string;
  details?: unknown;
}

export class ApiClientError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

/**
 * Header CSRF cho request thay đổi dữ liệu.
 *
 * Backend (Spring Security) phát cookie XSRF-TOKEN — cookie này cố ý KHÔNG
 * HttpOnly để JavaScript của chính trang đọc được và gửi lại qua header. Trang
 * của kẻ tấn công ở origin khác không đọc được cookie này, nên không giả được
 * header, dù trình duyệt có tự đính kèm cookie phiên.
 */
export function csrfHeaders(): Record<string, string> {
  const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]*)/);
  return match ? { "X-XSRF-TOKEN": decodeURIComponent(match[1]) } : {};
}

/**
 * Gọi API. Cookie phiên tự đi kèm nhờ same-origin (Vite proxy /api sang Spring
 * Boot khi phát triển). Lỗi được ném ra dưới dạng ApiClientError để component
 * bắt bằng `code` (NO_HEARTS, LESSON_LOCKED...) thay vì so khớp chuỗi tiếng Việt.
 */
export async function api<T>(
  path: string,
  init?: { method?: string; body?: unknown; signal?: AbortSignal },
): Promise<T> {
  const method = init?.method ?? "GET";
  const response = await fetch(path, {
    method,
    headers: {
      "content-type": "application/json",
      ...(method === "GET" ? {} : csrfHeaders()),
    },
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
    signal: init?.signal,
  });

  const text = await response.text();
  let data: unknown = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = {};
  }

  if (!response.ok) {
    const error = (data as { error?: ApiFailure }).error;
    throw new ApiClientError(
      response.status,
      error?.code ?? "INTERNAL_ERROR",
      error?.message ?? "Da co loi xay ra",
      error?.details,
    );
  }

  return data as T;
}
