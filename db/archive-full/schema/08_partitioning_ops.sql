-- =============================================================================
-- 08_partitioning_ops.sql — VẬN HÀNH: PHÂN MẢNH, JOB ĐỊNH KỲ, DỌN DỮ LIỆU
--
-- CHƯA CẦN CHẠY LÚC MỚI LÀM. Chỉ áp dụng khi session_answers vượt ~50 triệu
-- hàng (khoảng 5 triệu lượt học). Ghi sẵn ở đây để biết trước đường đi.
-- =============================================================================
USE `hoctienganh`;

-- -----------------------------------------------------------------------------
-- 1) PHÂN MẢNH session_answers theo tháng
--
-- Đánh đổi phải chấp nhận: MySQL KHÔNG cho phép khoá ngoại trên bảng đã phân
-- mảnh, và mọi UNIQUE key phải chứa cột phân mảnh. Vì vậy schema gốc (03) cố ý
-- không đặt FK từ session_answers sang exercises — để bước này không phải sửa
-- lại cấu trúc. FK sang lesson_sessions sẽ bị bỏ ở đây, ràng buộc chuyển lên
-- tầng app (dữ liệu này chỉ ghi thêm, không sửa, nên rủi ro thấp).
--
-- Lợi ích thật sự: xoá dữ liệu quá 12 tháng bằng ALTER TABLE ... DROP PARTITION
-- — tức thì, không sinh undo log, không khoá bảng như DELETE 20 triệu hàng.
-- -----------------------------------------------------------------------------
/*
ALTER TABLE session_answers DROP FOREIGN KEY fk_sa_session;

ALTER TABLE session_answers
  DROP PRIMARY KEY,
  ADD PRIMARY KEY (id, answered_at);

ALTER TABLE session_answers
  PARTITION BY RANGE COLUMNS (answered_at) (
    PARTITION p2026_01 VALUES LESS THAN ('2026-02-01'),
    PARTITION p2026_02 VALUES LESS THAN ('2026-03-01'),
    PARTITION p2026_03 VALUES LESS THAN ('2026-04-01'),
    PARTITION pmax     VALUES LESS THAN (MAXVALUE)
  );

-- Hằng tháng: tách thêm một mảnh mới ra khỏi pmax
-- ALTER TABLE session_answers REORGANIZE PARTITION pmax INTO (
--   PARTITION p2026_04 VALUES LESS THAN ('2026-05-01'),
--   PARTITION pmax     VALUES LESS THAN (MAXVALUE));

-- Dọn dữ liệu quá 12 tháng — tức thì:
-- ALTER TABLE session_answers DROP PARTITION p2025_04;
*/

-- -----------------------------------------------------------------------------
-- 2) JOB ĐỊNH KỲ
-- MySQL EVENT chỉ hợp cho việc nhẹ và không phụ thuộc timezone user.
-- Việc nặng (chốt hàng nghìn cohort) nên chạy bằng cron/queue ở tầng app để
-- chia lô và ghi log. Bật scheduler: SET GLOBAL event_scheduler = ON;
-- -----------------------------------------------------------------------------

DELIMITER $$

-- Chốt giải đấu: quét các cohort đã hết hạn, gọi thủ tục chốt từng phòng.
DROP PROCEDURE IF EXISTS sp_finalize_due_cohorts$$
CREATE PROCEDURE sp_finalize_due_cohorts()
BEGIN
  DECLARE v_done INT DEFAULT 0;
  DECLARE v_id   BIGINT UNSIGNED;
  DECLARE cur CURSOR FOR
    SELECT id FROM league_cohorts
     WHERE status <> 'closed' AND period_end < CURDATE()
     LIMIT 500;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_done = 1;

  OPEN cur;
  read_loop: LOOP
    FETCH cur INTO v_id;
    IF v_done = 1 THEN LEAVE read_loop; END IF;
    CALL sp_finalize_cohort(v_id);
  END LOOP;
  CLOSE cur;
END$$

-- Reset XP tuần cho toàn bộ user. Chạy theo lô để không khoá bảng quá lâu.
DROP PROCEDURE IF EXISTS sp_reset_weekly_xp$$
CREATE PROCEDURE sp_reset_weekly_xp()
BEGIN
  REPEAT
    UPDATE user_stats SET weekly_xp = 0 WHERE weekly_xp > 0 LIMIT 5000;
  UNTIL ROW_COUNT() = 0 END REPEAT;
END$$

-- Dọn rác định kỳ: session bỏ dở, session đăng nhập hết hạn, vật phẩm hết hạn.
DROP PROCEDURE IF EXISTS sp_nightly_cleanup$$
CREATE PROCEDURE sp_nightly_cleanup()
BEGIN
  UPDATE lesson_sessions
     SET state = 'abandoned'
   WHERE state = 'active' AND started_at < NOW() - INTERVAL 6 HOUR
   LIMIT 10000;

  DELETE FROM auth_sessions WHERE expires_at < NOW() LIMIT 10000;
  DELETE FROM auth_verification_tokens WHERE expires_at < NOW() LIMIT 10000;
  DELETE FROM user_inventory WHERE expires_at IS NOT NULL AND expires_at < NOW() LIMIT 10000;

  -- Xoá khỏi hộp lỗi sai những câu đã làm đúng 2 lần liên tiếp
  UPDATE user_mistakes SET resolved_at = NOW()
   WHERE resolved_at IS NULL AND correct_since >= 2
   LIMIT 10000;
END$$

-- Đồng bộ thống kê chất lượng câu hỏi (chạy 1 lần/ngày, KHÔNG realtime để
-- tránh hàng exercises bị nhiều phiên cùng ghi -> tranh chấp khoá).
DROP PROCEDURE IF EXISTS sp_refresh_exercise_stats$$
CREATE PROCEDURE sp_refresh_exercise_stats(IN p_since TIMESTAMP)
BEGIN
  UPDATE exercises e
    JOIN (
      SELECT exercise_id,
             COUNT(*)          AS attempts,
             SUM(is_correct)   AS correct
        FROM session_answers
       WHERE answered_at >= p_since
       GROUP BY exercise_id
    ) a ON a.exercise_id = e.id
     SET e.stat_attempts = e.stat_attempts + a.attempts,
         e.stat_correct  = e.stat_correct  + a.correct;
END$$

DELIMITER ;

-- Lịch chạy gợi ý (giờ UTC):
--   Chủ Nhật 17:00 UTC (00:00 thứ Hai VN) : sp_finalize_due_cohorts() rồi sp_reset_weekly_xp()
--   Mỗi ngày 18:00 UTC                    : sp_nightly_cleanup()
--   Mỗi ngày 19:00 UTC                    : sp_refresh_exercise_stats(NOW() - INTERVAL 1 DAY)

/*
CREATE EVENT IF NOT EXISTS ev_nightly_cleanup
  ON SCHEDULE EVERY 1 DAY STARTS '2026-01-01 18:00:00'
  DO CALL sp_nightly_cleanup();

CREATE EVENT IF NOT EXISTS ev_close_leagues
  ON SCHEDULE EVERY 1 WEEK STARTS '2026-01-04 17:00:00'
  DO BEGIN
    CALL sp_finalize_due_cohorts();
    CALL sp_reset_weekly_xp();
  END;
*/

-- -----------------------------------------------------------------------------
-- 3) KHI CẦN MỞ RỘNG THÊM
--   a. Redis đứng trước 2 truy vấn nóng nhất: v_user_header và bảng xếp hạng
--      (TTL 30-60s là đủ, người dùng không nhận ra độ trễ đó).
--   b. Read replica cho leaderboard / hồ sơ / thống kê; ghi vẫn về primary.
--   c. Khi đọc vượt sức 1 primary: sharding theo user_id (hash) là hướng tự
--      nhiên vì gần như mọi truy vấn đều có user_id ở vế trái; nội dung học
--      (courses..exercises) nhân bản toàn phần vì rất nhỏ.
--   d. Chuyển session_answers sang ClickHouse/BigQuery khi nhu cầu phân tích
--      lớn hơn nhu cầu vận hành.
-- -----------------------------------------------------------------------------
