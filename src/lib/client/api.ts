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
 * Gọi API nội bộ. Cookie phiên tự đi kèm nhờ same-origin.
 * Lỗi được ném ra dưới dạng ApiClientError để component bắt bằng `code`
 * (NO_HEARTS, LESSON_LOCKED...) thay vì so khớp chuỗi tiếng Việt.
 */
export async function api<T>(
  path: string,
  init?: { method?: string; body?: unknown; signal?: AbortSignal },
): Promise<T> {
  const response = await fetch(path, {
    method: init?.method ?? "GET",
    headers: { "content-type": "application/json" },
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
    signal: init?.signal,
  });

  const text = await response.text();
  const data = text ? JSON.parse(text) : {};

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
