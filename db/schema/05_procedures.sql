-- =============================================================================
-- 05_procedures.sql — LUỒNG GHI NGUYÊN TỬ
--
-- Vì sao dùng stored procedure cho "hoàn thành bài học":
--   Một lượt hoàn thành bài chạm vào 5 bảng (lesson_sessions,
--   user_lesson_progress, user_unit_progress, user_courses, user_stats).
--   Nếu tầng app gửi 5 round-trip riêng lẻ thì: transaction mở lâu -> giữ khoá
--   lâu; và lỡ đứt giữa chừng là XP đã cộng mà streak chưa cập nhật.
--   Gói vào một procedure: một round-trip, một transaction, hoặc trọn vẹn hoặc
--   không có gì. Nếu bạn thích viết ở tầng app (Prisma/Drizzle) thì phải giữ
--   ĐÚNG thứ tự và phạm vi transaction như dưới đây.
--
-- LƯU Ý: `p_local_date` do tầng app truyền xuống (ngày theo users.timezone), để
-- procedure không phụ thuộc bảng múi giờ của MySQL (mysql.time_zone thường
-- không được nạp trên RDS/PlanetScale) — và vì streak phải theo lịch của người
-- học, không theo UTC.
-- =============================================================================
USE `hoctienganh`;
-- Mỗi file tự khai báo bảng mã: client `mysql` không phải lúc nào cũng mặc định utf8mb4
-- (trong Docker là latin1), và mỗi file chạy trên một kết nối riêng.
SET NAMES utf8mb4;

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
    -- Phần dư thời gian được giữ lại (cộng đúng v_regen * v_interval giây),
    -- không làm mất tiến độ hồi tim dở dang của người dùng.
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
-- -----------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS sp_lose_heart$$
CREATE PROCEDURE sp_lose_heart(
  IN  p_user_id     BIGINT UNSIGNED,
  OUT o_hearts_left TINYINT
)
proc: BEGIN
  DECLARE v_hearts TINYINT UNSIGNED DEFAULT 0;

  CALL sp_sync_hearts(p_user_id);

  SELECT hearts INTO v_hearts FROM user_stats WHERE user_id = p_user_id FOR UPDATE;

  IF v_hearts = 0 THEN
    SET o_hearts_left = 0;
    LEAVE proc;
  END IF;

  -- Nếu đang đầy tim thì đây là lúc bắt đầu đếm giờ hồi
  UPDATE user_stats
     SET hearts_updated_at = IF(hearts = max_hearts, NOW(), hearts_updated_at),
         hearts            = hearts - 1
   WHERE user_id = p_user_id;

  SET o_hearts_left = v_hearts - 1;
END$$

-- -----------------------------------------------------------------------------
-- 3) HOÀN THÀNH BÀI HỌC — transaction lõi của hệ thống
--    mode = 'practice' -> bài luyện tập hồi tim: XP ít hơn, được +1 tim.
-- -----------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS sp_complete_lesson$$
CREATE PROCEDURE sp_complete_lesson(
  IN  p_session_id BIGINT UNSIGNED,
  IN  p_local_date DATE,
  OUT o_xp         SMALLINT UNSIGNED,
  OUT o_streak     SMALLINT UNSIGNED,
  OUT o_hearts     TINYINT UNSIGNED
)
proc: BEGIN
  DECLARE v_user        BIGINT UNSIGNED;
  DECLARE v_course      SMALLINT UNSIGNED;
  DECLARE v_lesson      INT UNSIGNED;
  DECLARE v_unit        SMALLINT UNSIGNED DEFAULT NULL;
  DECLARE v_mode        VARCHAR(20);
  DECLARE v_state       VARCHAR(20);
  DECLARE v_correct     TINYINT UNSIGNED DEFAULT 0;
  DECLARE v_total       TINYINT UNSIGNED DEFAULT 0;
  DECLARE v_hearts_lost TINYINT UNSIGNED DEFAULT 0;
  DECLARE v_duration    INT UNSIGNED DEFAULT 0;
  DECLARE v_xp          SMALLINT UNSIGNED DEFAULT 0;
  DECLARE v_acc         TINYINT UNSIGNED DEFAULT 0;
  DECLARE v_perfect     TINYINT UNSIGNED DEFAULT 0;
  DECLARE v_first       TINYINT UNSIGNED DEFAULT 0;
  DECLARE v_prev        SMALLINT UNSIGNED DEFAULT NULL;
  DECLARE v_last_date   DATE DEFAULT NULL;
  DECLARE v_streak      SMALLINT UNSIGNED DEFAULT 0;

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
    SET o_xp = 0, o_streak = 0;
    SELECT hearts INTO o_hearts FROM user_stats WHERE user_id = v_user;
    LEAVE proc;
  END IF;

  SET v_acc     = IF(v_total = 0, 0, FLOOR(100 * v_correct / v_total));
  SET v_perfect = IF(v_hearts_lost = 0, 1, 0);

  -- --- Phần thưởng ---------------------------------------------------------
  IF v_mode = 'practice' THEN
    -- Bài luyện tập hồi tim: XP thấp, đổi lại được 1 tim
    SET v_xp = 5;
    UPDATE user_stats
       SET hearts_updated_at = IF(hearts + 1 >= max_hearts, NOW(), hearts_updated_at),
           hearts            = LEAST(max_hearts, hearts + 1)
     WHERE user_id = v_user;
    UPDATE lesson_sessions SET hearts_restored = 1 WHERE id = p_session_id;
  ELSE
    SELECT COALESCE(xp_reward, 10), unit_id
      INTO v_xp, v_unit
      FROM lessons WHERE id = v_lesson;
    SET v_xp = v_xp + (v_perfect * 5);   -- thưởng thêm khi không mất tim nào
  END IF;

  -- --- 1. Chốt phiên -------------------------------------------------------
  UPDATE lesson_sessions
     SET state = 'completed', xp_earned = v_xp, completed_at = NOW()
   WHERE id = p_session_id;

  -- --- 2. Tiến độ node & unit ---------------------------------------------
  IF v_lesson IS NOT NULL AND v_mode IN ('lesson','unit_test') THEN
    SELECT times_completed INTO v_prev
      FROM user_lesson_progress
     WHERE user_id = v_user AND lesson_id = v_lesson;

    SET v_first = IF(v_prev IS NULL, 1, 0);

    INSERT INTO user_lesson_progress
      (user_id, lesson_id, status, best_accuracy, times_completed,
       perfect_count, first_completed_at, last_completed_at)
    VALUES
      (v_user, v_lesson, 'completed', v_acc, 1, v_perfect, NOW(), NOW())
    ON DUPLICATE KEY UPDATE
      status            = 'completed',
      best_accuracy     = GREATEST(best_accuracy, v_acc),
      times_completed   = times_completed + 1,
      perfect_count     = perfect_count + v_perfect,
      last_completed_at = NOW();

    IF v_first = 1 THEN
      INSERT INTO user_unit_progress (user_id, unit_id, lessons_completed)
      VALUES (v_user, v_unit, 1)
      ON DUPLICATE KEY UPDATE lessons_completed = lessons_completed + 1;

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
           last_studied_at   = NOW()
     WHERE user_id = v_user AND course_id = v_course;
  END IF;

  -- --- 3. Streak -----------------------------------------------------------
  SELECT last_activity_date, current_streak
    INTO v_last_date, v_streak
    FROM user_stats
   WHERE user_id = v_user
   FOR UPDATE;

  IF v_last_date IS NULL THEN
    SET v_streak = 1;                        -- ngày học đầu tiên
  ELSEIF v_last_date = p_local_date THEN
    SET v_streak = v_streak;                 -- đã tính streak hôm nay rồi
  ELSEIF v_last_date = p_local_date - INTERVAL 1 DAY THEN
    SET v_streak = v_streak + 1;             -- học liên tiếp
  ELSE
    SET v_streak = 1;                        -- đứt chuỗi, đếm lại
  END IF;

  -- --- 4. Chỉ số tổng hợp --------------------------------------------------
  -- today_xp phải được tính TRƯỚC khi last_activity_date bị ghi đè (MySQL đánh
  -- giá vế SET từ trái sang phải) — nhờ vậy sang ngày mới nó tự reset về v_xp.
  UPDATE user_stats
     SET total_xp           = total_xp + v_xp,
         today_xp           = IF(last_activity_date = p_local_date, today_xp + v_xp, v_xp),
         level              = GREATEST(level, FLOOR(SQRT((total_xp + v_xp) / 50)) + 1),
         total_lessons      = total_lessons + 1,
         total_exercises    = total_exercises + v_total,
         total_correct      = total_correct + v_correct,
         total_time_seconds = total_time_seconds + FLOOR(v_duration / 1000),
         perfect_lessons    = perfect_lessons + v_perfect,
         current_streak     = v_streak,
         longest_streak     = GREATEST(longest_streak, v_streak),
         streak_start_date  = IF(v_streak = 1, p_local_date, streak_start_date),
         last_activity_date = p_local_date
   WHERE user_id = v_user;

  COMMIT;

  SET o_xp = v_xp, o_streak = v_streak;
  SELECT hearts INTO o_hearts FROM user_stats WHERE user_id = v_user;
END$$

DELIMITER ;
