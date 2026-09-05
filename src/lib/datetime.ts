const DEFAULT_TZ = "Asia/Ho_Chi_Minh";

/**
 * Ngày "hôm nay" theo lịch của người học, dạng "YYYY-MM-DD".
 *
 * Đây là mảnh ghép then chốt của streak. Người ở Việt Nam học lúc 23:30 ngày
 * 5/9 phải được tính cho ngày 5/9, dù UTC đã sang 6/9. Vì vậy tầng app tính
 * ngày này rồi truyền xuống sp_complete_lesson, thay vì để MySQL dùng CURDATE()
 * (luôn là ngày UTC vì pool đặt time_zone = UTC).
 *
 * en-CA cho ra đúng định dạng ISO YYYY-MM-DD.
 */
export function localDate(timezone: string | null | undefined, at: Date = new Date()): string {
  const tz = isValidTimeZone(timezone) ? (timezone as string) : DEFAULT_TZ;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(at);
}

export function isValidTimeZone(tz: string | null | undefined): boolean {
  if (!tz) return false;
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Chênh lệch giây giữa hai mốc, không âm. */
export function secondsSince(from: Date | string): number {
  const t = typeof from === "string" ? new Date(from) : from;
  return Math.max(0, Math.floor((Date.now() - t.getTime()) / 1000));
}
