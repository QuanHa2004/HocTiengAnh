-- =============================================================================
-- 00_init.sql — Khởi tạo database & quy ước chung
-- Engine: MySQL 8.0+ (InnoDB). Yêu cầu 8.0 vì dùng: CHECK constraint, JSON,
--         functional index, INSTANT DDL, window function (cho leaderboard).
-- =============================================================================

CREATE DATABASE IF NOT EXISTS `hoctienganh`
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_0900_ai_ci;

USE `hoctienganh`;

SET NAMES utf8mb4;
-- QUY ƯỚC: MỌI cột TIMESTAMP/DATETIME lưu ở UTC.
-- Ngày "theo lịch người dùng" (streak, quest, activity) lưu kiểu DATE và được
-- tính ở tầng app theo users.timezone trước khi ghi xuống.
SET time_zone = '+00:00';

-- -----------------------------------------------------------------------------
-- QUY ƯỚC ĐẶT TÊN & KIỂU DỮ LIỆU
-- -----------------------------------------------------------------------------
-- 1. PK nội bộ luôn là số nguyên AUTO_INCREMENT (clustered index ngắn, ghi tuần tự,
--    tránh page-split như UUIDv4). Bảng nào lộ ra URL thì thêm cột `public_id`
--    CHAR(26) chứa ULID (sort được theo thời gian, không lộ số lượng user).
-- 2. Chọn width nhỏ nhất còn dư địa:
--      SMALLINT UNSIGNED  -> bảng nội dung nhỏ (courses, sections, units)
--      INT UNSIGNED       -> lessons, vocabulary
--      BIGINT UNSIGNED    -> users, exercises, session, ledger (dữ liệu tăng vô hạn)
--    Mỗi byte tiết kiệm ở PK được nhân lên trong TẤT CẢ secondary index của InnoDB.
-- 3. Bảng N-N / 1-1 dùng PK tổ hợp (user_id, xxx_id) để chính dữ liệu nằm luôn
--    trong clustered index -> đọc "toàn bộ tiến độ của 1 user" là 1 range scan.
-- 4. JSON chỉ dùng cho dữ liệu KHÔNG bao giờ lọc/join (payload cấu hình, đáp án
--    thô của user). Dữ liệu cần WHERE/ORDER BY luôn được chuẩn hoá thành cột.
-- 5. ENUM dùng cho tập giá trị ổn định (1 byte, đọc ra là chữ). Thêm giá trị mới
--    ở CUỐI danh sách -> ALTER TABLE ... ALGORITHM=INSTANT, không khoá bảng.
-- 6. Không dùng ON UPDATE CASCADE; dùng ON DELETE RESTRICT cho nội dung
--    (chặn xoá nhầm bài học đang có người học) và ON DELETE CASCADE cho dữ liệu
--    thuộc sở hữu user (xoá tài khoản là xoá sạch — phục vụ GDPR/quyền được quên).

-- Bảng cấu hình cân bằng game: đổi số liệu (tim hồi bao lâu, XP mỗi bài...)
-- mà không cần deploy lại code.
CREATE TABLE app_config (
  config_key    VARCHAR(64)  NOT NULL,
  config_value  JSON         NOT NULL,
  description   VARCHAR(255) NULL,
  updated_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (config_key)
) ENGINE=InnoDB COMMENT='Tham số cân bằng game, cache ở tầng app';
