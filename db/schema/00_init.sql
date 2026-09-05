-- =============================================================================
-- 00_init.sql — Khởi tạo database & quy ước chung
-- BẢN TỐI GIẢN: 21 bảng. Học + Tim + XP + Streak.
-- Chưa có: gems, cửa hàng, nhiệm vụ, giải đấu, thành tựu, SRS, kết bạn.
-- (Bản đầy đủ 44 bảng nằm ở db/archive-full/ để tham khảo khi mở rộng.)
--
-- Engine: MySQL 8.0+ (InnoDB). Cần 8.0 vì dùng CHECK constraint, JSON,
--         window function (ROW_NUMBER trong view learning path).
-- =============================================================================

CREATE DATABASE IF NOT EXISTS `hoctienganh`
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_0900_ai_ci;

USE `hoctienganh`;

SET NAMES utf8mb4;
-- QUY ƯỚC: MỌI cột TIMESTAMP lưu ở UTC.
-- Ngày "theo lịch người dùng" (streak) lưu kiểu DATE và được tính ở tầng app
-- theo users.timezone TRƯỚC khi ghi xuống.
SET time_zone = '+00:00';

-- -----------------------------------------------------------------------------
-- QUY ƯỚC ĐẶT TÊN & KIỂU DỮ LIỆU
-- -----------------------------------------------------------------------------
-- 1. PK nội bộ luôn là số nguyên AUTO_INCREMENT (clustered index ngắn, ghi tuần
--    tự, tránh page-split như UUIDv4). Bảng lộ ra URL thì thêm `public_id`
--    CHAR(26) chứa ULID (sort được theo thời gian, không lộ số lượng user).
-- 2. Chọn width nhỏ nhất còn dư địa:
--      SMALLINT UNSIGNED  -> bảng nội dung nhỏ (courses, sections, units)
--      INT UNSIGNED       -> lessons
--      BIGINT UNSIGNED    -> users, exercises, session (tăng vô hạn)
--    Mỗi byte tiết kiệm ở PK được nhân lên trong TẤT CẢ secondary index InnoDB.
-- 3. Bảng 1-1 / N-N dùng PK tổ hợp (user_id, xxx_id) để dữ liệu nằm luôn trong
--    clustered index -> đọc "toàn bộ tiến độ của 1 user" là 1 range scan.
-- 4. JSON chỉ dùng cho dữ liệu KHÔNG bao giờ lọc/join. Dữ liệu cần WHERE/ORDER
--    BY luôn được chuẩn hoá thành cột thật.
-- 5. ENUM cho tập giá trị ổn định (1 byte). Thêm giá trị mới ở CUỐI danh sách
--    -> ALTER TABLE ... ALGORITHM=INSTANT, không khoá bảng.
-- 6. ON DELETE RESTRICT cho nội dung (chặn xoá nhầm bài đang có người học),
--    ON DELETE CASCADE cho dữ liệu thuộc sở hữu user (xoá tài khoản là xoá sạch).

-- Bảng cấu hình cân bằng game: đổi số liệu (tim hồi bao lâu, XP mỗi bài...)
-- mà không cần deploy lại code.
CREATE TABLE app_config (
  config_key    VARCHAR(64)  NOT NULL,
  config_value  JSON         NOT NULL,
  description   VARCHAR(255) NULL,
  updated_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (config_key)
) ENGINE=InnoDB COMMENT='Tham so can bang game, cache o tang app';
