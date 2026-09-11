/**
 * Client HTTP dung chung cho cac script goi API Spring Boot.
 *
 * Hai viec ma fetch() tron khong tu lam:
 *   1. Giu cookie giua cac request (ht_session + XSRF-TOKEN) — nhu trinh duyet.
 *   2. CSRF: backend bat CSRF kieu SPA. Request POST/PUT/PATCH/DELETE phai gui lai
 *      gia tri cookie XSRF-TOKEN qua header X-XSRF-TOKEN. Chua co cookie thi goi
 *      mot GET truoc de server phat.
 */
export const DEFAULT_BASE = process.env.API_BASE ?? "http://localhost:8080";

const UNSAFE = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function createClient(base = DEFAULT_BASE) {
  const jar = new Map();

  function remember(res) {
    for (const line of res.headers.getSetCookie?.() ?? []) {
      const [pair, ...attrs] = line.split(";");
      const i = pair.indexOf("=");
      const name = pair.slice(0, i).trim();
      const value = pair.slice(i + 1).trim();
      const expired = attrs.some((a) => /^\s*max-age=0\s*$/i.test(a)) || value === "";
      if (expired) jar.delete(name);
      else jar.set(name, value);
    }
  }

  const cookieHeader = () => [...jar].map(([k, v]) => `${k}=${v}`).join("; ");

  async function send(method, path, init) {
    if (UNSAFE.has(method) && !jar.has("XSRF-TOKEN")) {
      remember(await fetch(`${base}/api/auth/me`, { headers: { cookie: cookieHeader() } }));
    }
    const headers = { ...(init.headers ?? {}) };
    if (jar.size > 0) headers.cookie = cookieHeader();
    if (UNSAFE.has(method) && jar.has("XSRF-TOKEN")) headers["x-xsrf-token"] = jar.get("XSRF-TOKEN");

    const res = await fetch(`${base}${path}`, { method, ...init, headers });
    remember(res);
    const text = await res.text();
    let body;
    try {
      body = text ? JSON.parse(text) : {};
    } catch {
      body = { raw: text.slice(0, 200) };
    }
    return { status: res.status, body, headers: res.headers };
  }

  return {
    base,
    /** Goi API voi body JSON. */
    request(method, path, body) {
      return send(method, path, {
        headers: { "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    },
    /** POST multipart/form-data. */
    postForm(path, form) {
      return send("POST", path, { body: form });
    },
    hasCookie: (name) => jar.has(name),
    /** Quen phien dang nhap (giu cookie CSRF). */
    forgetSession: () => jar.delete("ht_session"),
  };
}
