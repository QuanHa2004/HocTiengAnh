-- =============================================================================
-- 06_ops.sql — VẬN HÀNH: JOB DỌN DẸP, THỐNG KÊ, PHÂN MẢNH
-- CHƯA CẦN CHẠY LÚC MỚI LÀM (trừ 2 procedure dọn dẹp, nên chạy hằng đêm).
-- =============================================================================
USE `hoctienganh`;
-- Mỗi file tự khai báo bảng mã: client `mysql` không phải lúc nào cũng mặc định utf8mb4
-- (trong Docker là latin1), và mỗi file chạy trên một kết nối riêng.
SET NAMES utf8mb4;

DELIMITER $$

-- Dọn rác định kỳ: phiên học bỏ dở, phiên đăng nhập hết hạn, token hết hạn.
DROP PROCEDURE IF EXISTS sp_nightly_cleanup$$
CREATE PROCEDURE sp_nightly_cleanup()
BEGIN
  -- Người dùng đóng tab giữa bài -> phiên treo ở 'active' mãi mãi, làm hỏng
  -- tính năng "khôi phục bài đang dở". Sau 6 giờ thì coi như bỏ.
  UPDATE lesson_sessions
     SET state = 'abandoned'
   WHERE state = 'active' AND started_at < NOW() - INTERVAL 6 HOUR
   LIMIT 10000;

  DELETE FROM auth_sessions            WHERE expires_at < NOW() LIMIT 10000;
  DELETE FROM auth_verification_tokens WHERE expires_at < NOW() LIMIT 10000;
END$$

-- Đồng bộ thống kê chất lượng câu hỏi. Chạy 1 lần/ngày, KHÔNG realtime: nếu
-- cộng dồn stat_attempts ngay lúc trả lời thì hàng `exercises` của câu phổ biến
-- sẽ bị hàng trăm phiên tranh nhau ghi -> nghẽn khoá đúng trên đường nóng.
DROP PROCEDURE IF EXISTS sp_refresh_exercise_stats$$
CREATE PROCEDURE sp_refresh_exercise_stats(IN p_since TIMESTAMP)
BEGIN
  UPDATE exercises e
    JOIN (
      SELECT exercise_id,
             COUNT(*)        AS attempts,
             SUM(is_correct) AS correct
        FROM session_answers
       WHERE answered_at >= p_since
       GROUP BY exercise_id
    ) a ON a.exercise_id = e.id
     SET e.stat_attempts = e.stat_attempts + a.attempts,
         e.stat_correct  = e.stat_correct  + a.correct;
END$$

DELIMITER ;

-- Lịch chạy gợi ý (giờ UTC):
--   Mỗi ngày 18:00 UTC : CALL sp_nightly_cleanup();
--   Mỗi ngày 19:00 UTC : CALL sp_refresh_exercise_stats(NOW() - INTERVAL 1 DAY);
--
-- Chạy bằng cron ở tầng app (Vercel Cron / GitHub Actions) sẽ dễ theo dõi log
-- hơn MySQL EVENT. Nếu muốn dùng EVENT thì bật: SET GLOBAL event_scheduler = ON;
/*
CREATE EVENT IF NOT EXISTS ev_nightly_cleanup
  ON SCHEDULE EVERY 1 DAY STARTS '2026-01-01 18:00:00'
  DO CALL sp_nightly_cleanup();
*/

-- -----------------------------------------------------------------------------
-- PHÂN MẢNH session_answers theo tháng
-- Chỉ áp dụng khi bảng vượt ~50 triệu hàng (khoảng 5 triệu lượt học).
--
-- Đánh đổi phải chấp nhận: MySQL KHÔNG cho phép khoá ngoại trên bảng đã phân
-- mảnh, và mọi UNIQUE key phải chứa cột phân mảnh. Vì vậy schema gốc (03) cố ý
-- không đặt FK từ session_answers sang exercises — để bước này không phải sửa
-- lại cấu trúc.
--
-- Lợi ích thật sự: xoá dữ liệu quá 12 tháng bằng DROP PARTITION — tức thì,
-- không sinh undo log, không khoá bảng như DELETE 20 triệu hàng.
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
    PARTITION pmax     VALUES LESS THAN (MAXVALUE)
  );

-- Hằng tháng: tách thêm một mảnh mới ra khỏi pmax
-- ALTER TABLE session_answers REORGANIZE PARTITION pmax INTO (
--   PARTITION p2026_03 VALUES LESS THAN ('2026-04-01'),
--   PARTITION pmax     VALUES LESS THAN (MAXVALUE));

-- Dọn dữ liệu quá 12 tháng — tức thì:
-- ALTER TABLE session_answers DROP PARTITION p2025_01;
*/

-- -----------------------------------------------------------------------------
-- KHI CẦN MỞ RỘNG THÊM
--   a. Redis cache cho v_user_header (TTL 30-60s) nếu lượt đọc header tăng cao.
--   b. Read replica cho hồ sơ/thống kê; ghi vẫn về primary.
--   c. Bản schema đầy đủ (gems, cửa hàng, nhiệm vụ, giải đấu, thành tựu, SRS,
--      kết bạn — 44 bảng) nằm ở db/archive-full/ để tham khảo khi mở rộng.
-- -----------------------------------------------------------------------------
