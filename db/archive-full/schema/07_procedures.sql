-- =============================================================================
-- 07_procedures.sql — LUỒNG GHI NGUYÊN TỬ
--
-- Vì sao dùng stored procedure cho "hoàn thành bài học":
--   Một lượt hoàn thành bài chạm vào 8 bảng (session, lesson_progress,
--   unit_progress, user_courses, user_stats, daily_activity, league_members,
--   quests, gem_transactions). Nếu để tầng app gửi 9 round-trip riêng lẻ thì:
--     - mỗi round-trip là một lần chờ mạng, transaction mở lâu -> giữ khoá lâu
--     - lỡ đứt giữa chừng là XP cộng rồi mà streak chưa cập nhật
--   Gói vào một procedure: một round-trip, một transaction, hoặc trọn vẹn hoặc
--   không có gì. Nếu team thích viết ở tầng app thì phải giữ ĐÚNG thứ tự và
--   phạm vi transaction như dưới đây.
--
-- LƯU Ý: `p_local_date` do tầng app truyền xuống (ngày theo timezone user), để
-- procedure không phụ thuộc bảng múi giờ của MySQL (mysql.time_zone thường
-- không được nạp trên RDS/PlanetScale).
-- =============================================================================
USE `hoctienganh`;

DELIMITER $$

-- -----------------------------------------------------------------------------
-- 1) HỒI TIM LƯỜI — gọi trước mỗi lần đọc chỉ số hoặc bắt đầu phiên học.
--    Không cron, không quét bảng: chỉ đụng đúng hàng của user đang hoạt động.
-- -----------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS sp_sync_hearts$$
CREATE PROCEDURE sp_sync_hearts(IN p_user_id BIGINT UNSIGNED)
BEGIN
  DECLARE v_interval INT UNSIGNED DEFAULT 1800;  -- 30 phút / tim
  DECLARE v_elapsed  INT          DEFAULT 0;
  DECLARE v_regen    INT          DEFAULT 0;

  SELECT CAST(config_value ->> '$.regen_seconds' AS UNSIGNED)
    INTO v_interval
    FROM app_config
   WHERE config_key = 'hearts'
   LIMIT 1;

  SELECT TIMESTAMPDIFF(SECOND, hearts_updated_at, NOW())
    INTO v_elapsed
    FROM user_stats
   WHERE user_id = p_user_id;

  SET v_regen = FLOOR(v_elapsed / GREATEST(v_interval, 1));

  IF v_regen > 0 THEN
    -- Thứ tự gán quan trọng: MySQL đánh giá các vế SET từ trái sang phải, nên
    -- hearts_updated_at phải được tính TRƯỚC khi `hearts` bị ghi đè.
    UPDATE user_stats
       SET hearts_updated_at = CASE
                                 WHEN hearts + v_regen >= max_hearts THEN NOW()
                                 ELSE hearts_updated_at + INTERVAL (v_regen * v_interval) SECOND
                               END,
           hearts            = LEAST(max_hearts, hearts + v_regen)
     WHERE user_id = p_user_id
       AND hearts  < max_hearts;
  END IF;
END$$

-- -----------------------------------------------------------------------------
-- 2) TRỪ TIM khi trả lời sai. Trả về số tim còn lại để UI cập nhật header.
--    o_hearts_left = -1 nghĩa là user đang có tim vô hạn (Plus / vật phẩm).
-- -----------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS sp_lose_heart$$
CREATE PROCEDURE sp_lose_heart(
  IN  p_user_id      BIGINT UNSIGNED,
  IN  p_session_id   BIGINT UNSIGNED,
  OUT o_hearts_left  TINYINT
)
proc: BEGIN
  DECLARE v_unlimited TIMESTAMP DEFAULT NULL;
  DECLARE v_hearts    TINYINT UNSIGNED DEFAULT 0;

  CALL sp_sync_hearts(p_user_id);

  SELECT unlimited_hearts_until, hearts
    INTO v_unlimited, v_hearts
    FROM user_stats
   WHERE user_id = p_user_id
   FOR UPDATE;

  IF v_unlimited IS NOT NULL AND v_unlimited > NOW() THEN
    SET o_hearts_left = -1;
    LEAVE proc;
  END IF;

  IF v_hearts = 0 THEN
    SET o_hearts_left = 0;
    LEAVE proc;
  END IF;

  UPDATE user_stats
     SET hearts_updated_at = IF(hearts = max_hearts, NOW(), hearts_updated_at),
         hearts            = hearts - 1
   WHERE user_id = p_user_id;

  SET o_hearts_left = v_hearts - 1;

  INSERT INTO heart_events (user_id, delta, hearts_after, reason, session_id)
  VALUES (p_user_id, -1, o_hearts_left, 'wrong_answer', p_session_id);
END$$

-- -----------------------------------------------------------------------------
-- 3) HOÀN THÀNH BÀI HỌC — transaction lõi của toàn hệ thống
-- -----------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS sp_complete_lesson$$
CREATE PROCEDURE sp_complete_lesson(
  IN  p_session_id BIGINT UNSIGNED,
  IN  p_local_date DATE,
  OUT o_xp         SMALLINT UNSIGNED,
  OUT o_gems       SMALLINT UNSIGNED,
  OUT o_streak     SMALLINT UNSIGNED
)
proc: BEGIN
  DECLARE v_user       BIGINT UNSIGNED;
  DECLARE v_course     SMALLINT UNSIGNED;
  DECLARE v_lesson     INT UNSIGNED;
  DECLARE v_unit       SMALLINT UNSIGNED DEFAULT NULL;
  DECLARE v_mode       VARCHAR(20);
  DECLARE v_state      VARCHAR(20);
  DECLARE v_correct    TINYINT UNSIGNED DEFAULT 0;
  DECLARE v_total      TINYINT UNSIGNED DEFAULT 0;
  DECLARE v_hearts_lost TINYINT UNSIGNED DEFAULT 0;
  DECLARE v_duration   INT UNSIGNED DEFAULT 0;
  DECLARE v_xp         SMALLINT UNSIGNED DEFAULT 0;
  DECLARE v_gems       SMALLINT UNSIGNED DEFAULT 0;
  DECLARE v_acc        TINYINT UNSIGNED DEFAULT 0;
  DECLARE v_perfect    TINYINT UNSIGNED DEFAULT 0;
  DECLARE v_first      TINYINT UNSIGNED DEFAULT 0;
  DECLARE v_prev       SMALLINT UNSIGNED DEFAULT NULL;
  DECLARE v_last_date  DATE DEFAULT NULL;
  DECLARE v_streak     SMALLINT UNSIGNED DEFAULT 0;
  DECLARE v_freezes    TINYINT UNSIGNED DEFAULT 0;
  DECLARE v_cohort     BIGINT UNSIGNED DEFAULT NULL;

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  START TRANSACTION;

  -- Khoá hàng phiên: chặn double-submit từ hai tab / retry mạng
  SELECT user_id, course_id, lesson_id, mode, state,
         correct_count, total_exercises, hearts_lost, duration_ms
    INTO v_user, v_course, v_lesson, v_mode, v_state,
         v_correct, v_total, v_hearts_lost, v_duration
    FROM lesson_sessions
   WHERE id = p_session_id
   FOR UPDATE;

  -- Đã xử lý rồi -> thoát êm (idempotent), không cộng XP lần hai
  IF v_state <> 'active' THEN
    ROLLBACK;
    SET o_xp = 0, o_gems = 0, o_streak = 0;
    LEAVE proc;
  END IF;

  SET v_acc     = IF(v_total = 0, 0, FLOOR(100 * v_correct / v_total));
  SET v_perfect = IF(v_hearts_lost = 0, 1, 0);

  -- --- Phần thưởng ---------------------------------------------------------
  IF v_mode = 'review_hearts' THEN
    -- Bài ôn để hồi tim: không thưởng XP nhiều, đổi lại được 1 tim
    SET v_xp = 5;
    UPDATE user_stats
       SET hearts_updated_at = IF(hearts + 1 >= max_hearts, NOW(), hearts_updated_at),
           hearts            = LEAST(max_hearts, hearts + 1)
     WHERE user_id = v_user;

    INSERT INTO heart_events (user_id, delta, hearts_after, reason, session_id)
    SELECT v_user, 1, hearts, 'practice_reward', p_session_id
      FROM user_stats WHERE user_id = v_user;

    UPDATE lesson_sessions SET hearts_restored = 1 WHERE id = p_session_id;
  ELSE
    SELECT COALESCE(xp_reward, 10), COALESCE(gem_reward, 0), unit_id
      INTO v_xp, v_gems, v_unit
      FROM lessons WHERE id = v_lesson;
    SET v_xp = v_xp + (v_perfect * 5);   -- thưởng thêm khi không mất tim nào
  END IF;

  -- --- 1. Chốt phiên -------------------------------------------------------
  UPDATE lesson_sessions
     SET state = 'completed', xp_earned = v_xp, gems_earned = v_gems, completed_at = NOW()
   WHERE id = p_session_id;

  -- --- 2. Tiến độ node & unit ---------------------------------------------
  IF v_lesson IS NOT NULL AND v_mode IN ('lesson','unit_test','story') THEN
    SELECT times_completed INTO v_prev
      FROM user_lesson_progress
     WHERE user_id = v_user AND lesson_id = v_lesson;

    SET v_first = IF(v_prev IS NULL, 1, 0);

    INSERT INTO user_lesson_progress
      (user_id, lesson_id, status, crowns, best_accuracy, times_completed,
       perfect_count, first_completed_at, last_completed_at)
    VALUES
      (v_user, v_lesson, 'completed', 1, v_acc, 1, v_perfect, NOW(), NOW())
    ON DUPLICATE KEY UPDATE
      status            = 'completed',
      crowns            = LEAST(crowns + 1, 5),
      best_accuracy     = GREATEST(best_accuracy, v_acc),
      times_completed   = times_completed + 1,
      perfect_count     = perfect_count + v_perfect,
      last_completed_at = NOW();

    IF v_first = 1 THEN
      INSERT INTO user_unit_progress (user_id, unit_id, lessons_completed, crowns)
      VALUES (v_user, v_unit, 1, 1)
      ON DUPLICATE KEY UPDATE
        lessons_completed = lessons_completed + 1,
        crowns            = crowns + 1;

      UPDATE user_unit_progress uup
        JOIN units un ON un.id = uup.unit_id
         SET uup.is_completed = 1, uup.completed_at = NOW()
       WHERE uup.user_id = v_user
         AND uup.unit_id = v_unit
         AND uup.lessons_completed >= un.lesson_count;
    END IF;

    UPDATE user_courses
       SET xp_in_course      = xp_in_course + v_xp,
           lessons_completed = lessons_completed + v_first,
           crowns            = crowns + v_first,
           last_studied_at   = NOW()
     WHERE user_id = v_user AND course_id = v_course;
  END IF;

  -- --- 3. Streak -----------------------------------------------------------
  SELECT last_activity_date, current_streak, streak_freezes
    INTO v_last_date, v_streak, v_freezes
    FROM user_stats
   WHERE user_id = v_user
   FOR UPDATE;

  IF v_last_date IS NULL THEN
    SET v_streak = 1;
  ELSEIF v_last_date = p_local_date THEN
    SET v_streak = v_streak;                                   -- đã tính hôm nay
  ELSEIF v_last_date = p_local_date - INTERVAL 1 DAY THEN
    SET v_streak = v_streak + 1;                               -- liên tiếp
  ELSEIF v_last_date = p_local_date - INTERVAL 2 DAY AND v_freezes > 0 THEN
    SET v_streak = v_streak + 1, v_freezes = v_freezes - 1;    -- bảo hiểm cứu
  ELSE
    SET v_streak = 1;                                          -- đứt chuỗi
  END IF;

  -- --- 4. Chỉ số tổng hợp --------------------------------------------------
  UPDATE user_stats
     SET total_xp           = total_xp + v_xp,
         weekly_xp          = weekly_xp + v_xp,
         today_xp           = IF(last_activity_date = p_local_date, today_xp + v_xp, v_xp),
         level              = GREATEST(level, FLOOR(SQRT((total_xp + v_xp) / 50)) + 1),
         total_lessons      = total_lessons + 1,
         total_exercises    = total_exercises + v_total,
         total_correct      = total_correct + v_correct,
         total_time_seconds = total_time_seconds + FLOOR(v_duration / 1000),
         perfect_lessons    = perfect_lessons + v_perfect,
         current_streak     = v_streak,
         longest_streak     = GREATEST(longest_streak, v_streak),
         streak_freezes     = v_freezes,
         streak_start_date  = IF(v_streak = 1, p_local_date, streak_start_date),
         last_activity_date = p_local_date
   WHERE user_id = v_user;

  -- --- 5. Nhật ký ngày (nguồn dữ liệu heatmap streak) ----------------------
  INSERT INTO user_daily_activity
    (user_id, activity_date, xp_earned, lessons_completed,
     exercises_total, exercises_correct, time_spent_seconds)
  VALUES
    (v_user, p_local_date, v_xp, 1, v_total, v_correct, FLOOR(v_duration / 1000))
  ON DUPLICATE KEY UPDATE
    xp_earned          = xp_earned + v_xp,
    lessons_completed  = lessons_completed + 1,
    exercises_total    = exercises_total + v_total,
    exercises_correct  = exercises_correct + v_correct,
    time_spent_seconds = time_spent_seconds + FLOOR(v_duration / 1000);

  UPDATE user_daily_activity uda
    JOIN user_stats st ON st.user_id = uda.user_id
     SET uda.goal_met = 1
   WHERE uda.user_id = v_user
     AND uda.activity_date = p_local_date
     AND uda.xp_earned >= st.daily_xp_goal;

  -- --- 6. XP giải đấu (cộng dồn, KHÔNG bao giờ SUM lại từ session) ---------
  SELECT current_cohort_id INTO v_cohort FROM user_league_state WHERE user_id = v_user;
  IF v_cohort IS NOT NULL THEN
    UPDATE league_members SET xp = xp + v_xp
     WHERE cohort_id = v_cohort AND user_id = v_user;
  END IF;

  -- --- 7. Nhiệm vụ hằng ngày ----------------------------------------------
  -- Quest theo XP và theo số bài học. Vế SET đặt completed_at TRƯỚC progress vì
  -- MySQL đánh giá trái->phải: cần đọc `progress` cũ để biết vừa mới cán đích.
  UPDATE user_quests q
    JOIN quest_templates t ON t.id = q.template_id
     SET q.completed_at = IF(q.progress + IF(t.metric = 'xp_earned', v_xp, 1) >= q.target_value,
                             NOW(), NULL),
         q.progress     = LEAST(q.target_value,
                                q.progress + IF(t.metric = 'xp_earned', v_xp, 1))
   WHERE q.user_id      = v_user
     AND q.quest_date   = p_local_date
     AND q.completed_at IS NULL
     AND t.metric IN ('xp_earned', 'lessons_completed');

  -- Quest "hoàn thành bài không mất tim nào"
  IF v_perfect = 1 THEN
    UPDATE user_quests q
      JOIN quest_templates t ON t.id = q.template_id
       SET q.completed_at = IF(q.progress + 1 >= q.target_value, NOW(), NULL),
           q.progress     = LEAST(q.target_value, q.progress + 1)
     WHERE q.user_id      = v_user
       AND q.quest_date   = p_local_date
       AND q.completed_at IS NULL
       AND t.metric       = 'perfect_lessons';
  END IF;

  -- --- 8. Gem (qua sổ cái, có khoá chống trùng) ----------------------------
  IF v_gems > 0 THEN
    INSERT IGNORE INTO gem_transactions
      (user_id, amount, balance_after, reason, ref_type, ref_id, idempotency_key)
    SELECT v_user, v_gems, gems + v_gems, 'lesson_complete', 'session', p_session_id,
           CONCAT('session:', p_session_id)
      FROM user_stats WHERE user_id = v_user;

    IF ROW_COUNT() > 0 THEN
      UPDATE user_stats SET gems = gems + v_gems WHERE user_id = v_user;
    END IF;
  END IF;

  COMMIT;

  SET o_xp = v_xp, o_gems = v_gems, o_streak = v_streak;
END$$

-- -----------------------------------------------------------------------------
-- 4) XẾP USER VÀO PHÒNG THI ĐẤU của tuần hiện tại.
--    Gọi khi user kiếm XP đầu tiên trong tuần (lazy), không cần job xếp trước
--    cho toàn bộ user — phần lớn user không hoạt động mỗi tuần.
-- -----------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS sp_join_league_cohort$$
CREATE PROCEDURE sp_join_league_cohort(
  IN  p_user_id      BIGINT UNSIGNED,
  IN  p_week_start   DATE,
  OUT o_cohort_id    BIGINT UNSIGNED
)
BEGIN
  DECLARE v_league TINYINT UNSIGNED DEFAULT 1;
  DECLARE v_size   TINYINT UNSIGNED DEFAULT 30;

  INSERT INTO user_league_state (user_id, league_id)
  VALUES (p_user_id, 1)
  ON DUPLICATE KEY UPDATE user_id = user_id;

  SELECT league_id INTO v_league FROM user_league_state WHERE user_id = p_user_id;
  SELECT cohort_size INTO v_size FROM leagues WHERE id = v_league;

  -- Tìm phòng còn chỗ; khoá hàng để hai user vào cùng lúc không vượt sĩ số
  SELECT id INTO o_cohort_id
    FROM league_cohorts
   WHERE league_id = v_league AND period_start = p_week_start
     AND status = 'open' AND member_count < v_size
   ORDER BY member_count DESC
   LIMIT 1
   FOR UPDATE SKIP LOCKED;

  IF o_cohort_id IS NULL THEN
    INSERT INTO league_cohorts (league_id, period_start, period_end)
    VALUES (v_league, p_week_start, p_week_start + INTERVAL 6 DAY);
    SET o_cohort_id = LAST_INSERT_ID();
  END IF;

  INSERT IGNORE INTO league_members (cohort_id, user_id) VALUES (o_cohort_id, p_user_id);

  UPDATE league_cohorts
     SET member_count = member_count + 1,
         status = IF(member_count + 1 >= v_size, 'full', 'open')
   WHERE id = o_cohort_id;

  UPDATE user_league_state SET current_cohort_id = o_cohort_id WHERE user_id = p_user_id;
END$$

-- -----------------------------------------------------------------------------
-- 5) CHỐT MỘT PHÒNG THI ĐẤU (chạy tối Chủ Nhật cho từng cohort)
--    Xếp hạng bằng window function -> 1 câu lệnh cho cả 30 người.
-- -----------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS sp_finalize_cohort$$
CREATE PROCEDURE sp_finalize_cohort(IN p_cohort_id BIGINT UNSIGNED)
BEGIN
  DECLARE v_league  TINYINT UNSIGNED;
  DECLARE v_promote TINYINT UNSIGNED;
  DECLARE v_demote  TINYINT UNSIGNED;
  DECLARE v_count   TINYINT UNSIGNED;
  DECLARE v_maxtier TINYINT UNSIGNED;

  SELECT c.league_id, l.promote_count, l.demote_count, c.member_count
    INTO v_league, v_promote, v_demote, v_count
    FROM league_cohorts c JOIN leagues l ON l.id = c.league_id
   WHERE c.id = p_cohort_id;

  SELECT MAX(tier) INTO v_maxtier FROM leagues;

  START TRANSACTION;

  UPDATE league_members m
    JOIN (
      SELECT user_id,
             RANK() OVER (ORDER BY xp DESC, joined_at ASC) AS rk
        FROM league_members
       WHERE cohort_id = p_cohort_id
    ) r ON r.user_id = m.user_id
    JOIN leagues lg ON lg.id = v_league
     SET m.final_rank  = r.rk,
         m.result      = CASE
                           WHEN m.xp = 0                     THEN 'demoted'
                           WHEN r.rk <= v_promote            THEN 'promoted'
                           WHEN r.rk >  v_count - v_demote   THEN 'demoted'
                           ELSE 'stayed'
                         END,
         m.reward_gems = CASE r.rk
                           WHEN 1 THEN lg.reward_gems_1st
                           WHEN 2 THEN lg.reward_gems_2nd
                           WHEN 3 THEN lg.reward_gems_3rd
                           ELSE 0
                         END
   WHERE m.cohort_id = p_cohort_id;

  -- Trả thưởng gem qua sổ cái (idempotency_key chặn chạy job hai lần)
  INSERT IGNORE INTO gem_transactions
    (user_id, amount, balance_after, reason, ref_type, ref_id, idempotency_key)
  SELECT m.user_id, m.reward_gems, s.gems + m.reward_gems, 'league_reward',
         'league_cohort', p_cohort_id,
         CONCAT('league:', p_cohort_id, ':', m.user_id)
    FROM league_members m JOIN user_stats s ON s.user_id = m.user_id
   WHERE m.cohort_id = p_cohort_id AND m.reward_gems > 0;

  UPDATE user_stats s
    JOIN league_members m ON m.user_id = s.user_id AND m.cohort_id = p_cohort_id
     SET s.gems = s.gems + m.reward_gems
   WHERE m.reward_gems > 0;

  -- Lên/xuống hạng cho tuần sau
  UPDATE user_league_state u
    JOIN league_members m ON m.user_id = u.user_id AND m.cohort_id = p_cohort_id
     SET u.league_id = CASE m.result
                         WHEN 'promoted' THEN LEAST(u.league_id + 1, v_maxtier)
                         WHEN 'demoted'  THEN GREATEST(u.league_id - 1, 1)
                         ELSE u.league_id
                       END,
         u.top3_finishes   = u.top3_finishes + IF(m.final_rank <= 3, 1, 0),
         u.current_cohort_id = NULL;

  UPDATE user_league_state SET best_league_id = GREATEST(best_league_id, league_id)
   WHERE user_id IN (SELECT user_id FROM league_members WHERE cohort_id = p_cohort_id);

  UPDATE league_cohorts SET status = 'closed', finalized_at = NOW() WHERE id = p_cohort_id;

  COMMIT;
END$$

DELIMITER ;
