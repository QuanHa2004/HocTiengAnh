import type { AuthUser } from "@/lib/auth";
import { getHeartsConfig } from "@/lib/config";
import { execute, queryOne, type Row } from "@/lib/db";
import { localDate } from "@/lib/datetime";
import { buildHeartsState, syncHearts } from "@/lib/hearts";
import { ApiError } from "@/lib/http";
import type { HeartsState } from "@/types/api";

interface HeaderRow extends Row {
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  course_id: number | null;
  course_title: string | null;
  course_flag: string | null;
  hearts: number;
  max_hearts: number;
  hearts_updated_at: Date;
  total_xp: number;
  level: number;
  today_xp: number;
  daily_xp_goal: number;
  current_streak: number;
  longest_streak: number;
  last_activity_date: string | null;
}

export interface HeaderStats {
  user: { username: string; displayName: string | null; avatarUrl: string | null; timezone: string };
  course: { id: number; title: string | null; flag: string | null } | null;
  hearts: HeartsState;
  xp: { total: number; level: number; today: number; dailyGoal: number; goalMet: boolean };
  streak: {
    current: number;
    longest: number;
    lastActivityDate: string | null;
    activeToday: boolean;
  };
}

/**
 * Dữ liệu cho sticky header: cờ, tim, XP, streak, mục tiêu ngày.
 *
 * Dùng chung cho cả Server Component (layout gọi trực tiếp, không qua HTTP) và
 * route /api/me/stats (client gọi để làm mới sau mỗi bài học). Một nguồn duy
 * nhất nên hai chỗ không bao giờ lệch nhau.
 */
export async function getHeaderStats(user: AuthUser): Promise<HeaderStats> {
  await syncHearts(user.id);

  const [row, config] = await Promise.all([
    queryOne<HeaderRow>(`SELECT * FROM v_user_header WHERE user_id = ? LIMIT 1`, [user.id]),
    getHeartsConfig(),
  ]);
  if (!row) throw ApiError.notFound("Khong tim thay chi so nguoi dung");

  // Cập nhật dấu vết hoạt động tối đa 5 phút/lần: WHERE lọc sẵn nên phần lớn
  // request chỉ tốn một lần kiểm tra khoá chính, không ghi gì.
  await execute(
    `UPDATE users SET last_active_at = NOW()
      WHERE id = ? AND (last_active_at IS NULL OR last_active_at < NOW() - INTERVAL 5 MINUTE)`,
    [user.id],
  );

  const today = localDate(user.timezone);
  // today_xp là bộ đếm được sp_complete_lesson reset khi sang ngày mới. Nếu hôm
  // nay user chưa học bài nào thì cột đó vẫn giữ số của ngày hôm trước.
  const todayXp = row.last_activity_date === today ? row.today_xp : 0;

  return {
    user: {
      username: row.username,
      displayName: row.display_name,
      avatarUrl: row.avatar_url,
      timezone: user.timezone,
    },
    course: row.course_id
      ? { id: row.course_id, title: row.course_title, flag: row.course_flag }
      : null,
    hearts: buildHeartsState(
      row.hearts,
      row.max_hearts,
      row.hearts_updated_at,
      config.regen_seconds,
    ),
    xp: {
      total: row.total_xp,
      level: row.level,
      today: todayXp,
      dailyGoal: row.daily_xp_goal,
      goalMet: todayXp >= row.daily_xp_goal,
    },
    streak: {
      current: row.current_streak,
      longest: row.longest_streak,
      lastActivityDate: row.last_activity_date,
      activeToday: row.last_activity_date === today,
    },
  };
}
