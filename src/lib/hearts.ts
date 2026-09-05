import { getHeartsConfig } from "@/lib/config";
import { callProcedure, queryOne, type Row } from "@/lib/db";
import type { HeartsState } from "@/types/api";

interface HeartsRow extends Row {
  hearts: number;
  max_hearts: number;
  hearts_updated_at: Date;
}

/**
 * Áp dụng số tim đã hồi kể từ lần cập nhật trước.
 *
 * Gọi hàm này TRƯỚC mọi thao tác đọc/ghi liên quan tới tim. Không có cron nào
 * cộng tim cho user — số tim chỉ đúng sau khi được "đồng bộ lười" ở đây.
 */
export async function syncHearts(userId: number): Promise<void> {
  await callProcedure("sp_sync_hearts", [userId]);
}

/** Đọc trạng thái tim kèm đếm ngược tới tim kế tiếp (đã đồng bộ sẵn). */
export async function getHeartsState(userId: number): Promise<HeartsState> {
  await syncHearts(userId);

  const [row, config] = await Promise.all([
    queryOne<HeartsRow>(
      `SELECT hearts, max_hearts, hearts_updated_at
         FROM user_stats WHERE user_id = ? LIMIT 1`,
      [userId],
    ),
    getHeartsConfig(),
  ]);

  if (!row) {
    return { hearts: 0, maxHearts: 0, secondsToNextHeart: null, nextHeartAt: null };
  }

  return buildHeartsState(row.hearts, row.max_hearts, row.hearts_updated_at, config.regen_seconds);
}

export function buildHeartsState(
  hearts: number,
  maxHearts: number,
  updatedAt: Date,
  regenSeconds: number,
): HeartsState {
  if (hearts >= maxHearts) {
    return { hearts, maxHearts, secondsToNextHeart: null, nextHeartAt: null };
  }

  // sp_sync_hearts đã dồn hearts_updated_at tới mốc gần nhất, nên tim kế tiếp
  // luôn là mốc đó cộng đúng một chu kỳ.
  const nextAt = new Date(updatedAt.getTime() + regenSeconds * 1000);
  const remaining = Math.max(0, Math.ceil((nextAt.getTime() - Date.now()) / 1000));

  return {
    hearts,
    maxHearts,
    secondsToNextHeart: remaining,
    nextHeartAt: nextAt.toISOString(),
  };
}

/** Trừ 1 tim. Trả về số tim còn lại (0 nếu đã hết trước đó). */
export async function loseHeart(userId: number): Promise<number> {
  const out = await callProcedure<{ hearts_left: number }>(
    "sp_lose_heart",
    [userId],
    ["hearts_left"],
  );
  return Number(out.hearts_left ?? 0);
}
