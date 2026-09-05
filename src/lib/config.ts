import { queryOne, type Row } from "@/lib/db";

/**
 * Đọc tham số cân bằng game từ bảng app_config.
 *
 * Cache trong bộ nhớ 60 giây: các giá trị này được đọc ở gần như mọi request
 * (tính tim hồi, tính XP) nhưng chỉ đổi khi người vận hành chỉnh luật chơi.
 */
const TTL_MS = 60_000;
const cache = new Map<string, { value: unknown; at: number }>();

interface ConfigRow extends Row {
  config_value: unknown;
}

export async function getConfig<T>(key: string, fallback: T): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value as T;

  const row = await queryOne<ConfigRow>(
    `SELECT config_value FROM app_config WHERE config_key = ? LIMIT 1`,
    [key],
  );

  // Driver trả JSON đã parse sẵn; vẫn phòng trường hợp nhận về chuỗi.
  let value: T = fallback;
  if (row?.config_value != null) {
    value =
      typeof row.config_value === "string"
        ? (JSON.parse(row.config_value) as T)
        : (row.config_value as T);
  }

  cache.set(key, { value, at: Date.now() });
  return value;
}

/** Xoá cache — gọi sau khi admin sửa app_config. */
export function invalidateConfig(key?: string) {
  if (key) cache.delete(key);
  else cache.clear();
}

export interface HeartsConfig {
  max: number;
  regen_seconds: number;
}

export interface XpConfig {
  per_lesson: number;
  perfect_bonus: number;
  practice_xp: number;
  level_divisor: number;
}

export const getHeartsConfig = () =>
  getConfig<HeartsConfig>("hearts", { max: 5, regen_seconds: 1800 });

export const getXpConfig = () =>
  getConfig<XpConfig>("xp", {
    per_lesson: 10,
    perfect_bonus: 5,
    practice_xp: 5,
    level_divisor: 50,
  });
