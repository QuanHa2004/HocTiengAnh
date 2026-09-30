-- =============================================================================
-- SEED 01 — Cấu hình cân bằng game & ngôn ngữ
-- =============================================================================
USE `hoctienganh`;
-- Mỗi file tự khai báo bảng mã: client `mysql` không phải lúc nào cũng mặc định utf8mb4
-- (trong Docker là latin1), và mỗi file chạy trên một kết nối riêng.
SET NAMES utf8mb4;

-- Đổi số ở đây là đổi luật chơi, không cần deploy lại code.
INSERT INTO app_config (config_key, config_value, description) VALUES
  ('hearts', JSON_OBJECT('max', 5, 'regen_seconds', 1800),
             'Tim toi da 5, hoi 1 tim moi 30 phut'),
  ('xp',     JSON_OBJECT('per_lesson', 10, 'perfect_bonus', 5,
                         'practice_xp', 5, 'level_divisor', 50),
             'level = FLOOR(SQRT(total_xp/50)) + 1'),
  ('goal',   JSON_OBJECT('default_daily_xp', 30),
             'Muc tieu XP moi ngay mac dinh')
ON DUPLICATE KEY UPDATE config_value = VALUES(config_value);

INSERT INTO languages (id, code, name, native_name, flag_emoji) VALUES
  (1, 'vi', 'Vietnamese', 'Tiếng Việt', '🇻🇳'),
  (2, 'en', 'English',    'Tiếng Anh',  '🇬🇧')
ON DUPLICATE KEY UPDATE name = VALUES(name);
