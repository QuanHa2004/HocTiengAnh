-- =============================================================================
-- 02_users.sql — NGƯỜI DÙNG, XÁC THỰC, CHỈ SỐ GAMIFICATION (6 bảng)
--
-- Nguyên tắc tách bảng ở đây (quan trọng cho hiệu năng):
--   users        : dữ liệu định danh, ĐỌC nhiều - GHI cực hiếm  -> cache được
--   user_stats   : tim/XP/streak, GHI liên tục sau mỗi câu trả lời
--   user_settings: cấu hình, không nằm trong luồng học
-- Nếu gộp hết vào `users`, mỗi lần trừ 1 tim sẽ ghi lại cả hàng chứa email +
-- password_hash, làm bẩn buffer pool và tranh chấp khoá với luồng đăng nhập
-- đang đọc chính hàng đó. Tách 1-1 giữ hàng nóng nhỏ gọn.
-- =============================================================================
USE `hoctienganh`;
-- Mỗi file tự khai báo bảng mã: client `mysql` không phải lúc nào cũng mặc định utf8mb4
-- (trong Docker là latin1), và mỗi file chạy trên một kết nối riêng.
SET NAMES utf8mb4;

-- -----------------------------------------------------------------------------
-- Tài khoản
-- -----------------------------------------------------------------------------
CREATE TABLE users (
  id                BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  public_id         CHAR(26) NOT NULL COMMENT 'ULID dung tren URL, khong lo so luong user',
  email             VARCHAR(255) NOT NULL,
  email_verified_at TIMESTAMP NULL,
  password_hash     VARCHAR(255) NULL COMMENT 'NULL neu chi dang nhap bang OAuth',
  username          VARCHAR(32)  NOT NULL,
  display_name      VARCHAR(64)  NULL,
  avatar_url        VARCHAR(512) NULL,
  timezone          VARCHAR(64)  NOT NULL DEFAULT 'Asia/Ho_Chi_Minh'
                      COMMENT 'BAT BUOC: dung de tinh "hom nay" khi cham streak',
  locale            VARCHAR(10)  NOT NULL DEFAULT 'vi',
  role              ENUM('learner','editor','admin') NOT NULL DEFAULT 'learner',
  status            ENUM('active','suspended','deleted') NOT NULL DEFAULT 'active',
  current_course_id SMALLINT UNSIGNED NULL COMMENT 'Khoa hoc dang mo, hien co o header',
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  last_active_at    TIMESTAMP NULL COMMENT 'Cap nhat toi da 1 lan/5 phut, khong ghi moi request',
  deleted_at        TIMESTAMP NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uk_users_public_id (public_id),
  UNIQUE KEY uk_users_email (email),
  UNIQUE KEY uk_users_username (username),
  KEY idx_users_status (status, last_active_at),
  CONSTRAINT fk_users_course FOREIGN KEY (current_course_id) REFERENCES courses (id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- CHỈ SỐ GAMIFICATION (1-1 với users) — hàng "nóng" nhất hệ thống
--
-- Cơ chế HỒI TIM không dùng cron:
--   Không có job nào quét toàn bộ user để cộng tim. Lưu `hearts` +
--   `hearts_updated_at` rồi tính LƯỜI tại thời điểm đọc:
--     regen  = FLOOR(TIMESTAMPDIFF(SECOND, hearts_updated_at, NOW()) / interval)
--     hearts = LEAST(max_hearts, hearts + regen)
--   Xem sp_sync_hearts trong 05_procedures.sql.
--   -> O(1) cho user đang hoạt động, 0 chi phí cho user không hoạt động.
-- -----------------------------------------------------------------------------
CREATE TABLE user_stats (
  user_id            BIGINT UNSIGNED NOT NULL,

  -- HEARTS
  hearts             TINYINT UNSIGNED NOT NULL DEFAULT 5,
  max_hearts         TINYINT UNSIGNED NOT NULL DEFAULT 5,
  hearts_updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                       COMMENT 'Moc thoi gian de tinh so tim da hoi',

  -- XP & LEVEL
  total_xp           INT UNSIGNED NOT NULL DEFAULT 0,
  today_xp           SMALLINT UNSIGNED NOT NULL DEFAULT 0
                       COMMENT 'Cho vong tron muc tieu ngay; reset khi sang ngay moi',
  level              SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  daily_xp_goal      SMALLINT UNSIGNED NOT NULL DEFAULT 30,

  -- STREAK
  current_streak     SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  longest_streak     SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  last_activity_date DATE NULL COMMENT 'Ngay theo timezone cua user, KHONG phai UTC',
  streak_start_date  DATE NULL,

  -- Bộ đếm tổng hợp (tránh COUNT/SUM trên bảng session hàng triệu hàng)
  total_lessons      INT UNSIGNED NOT NULL DEFAULT 0,
  total_exercises    INT UNSIGNED NOT NULL DEFAULT 0,
  total_correct      INT UNSIGNED NOT NULL DEFAULT 0,
  total_time_seconds INT UNSIGNED NOT NULL DEFAULT 0,
  perfect_lessons    INT UNSIGNED NOT NULL DEFAULT 0,

  updated_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  KEY idx_stats_streak (current_streak DESC) COMMENT 'Bang vang streak (neu can sau nay)',
  CONSTRAINT fk_stats_user   FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT ck_stats_hearts CHECK (hearts <= max_hearts)
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- Cấu hình cá nhân (đọc 1 lần lúc vào app, không nằm trong luồng nóng)
-- -----------------------------------------------------------------------------
CREATE TABLE user_settings (
  user_id          BIGINT UNSIGNED NOT NULL,
  sound_effects    TINYINT(1) NOT NULL DEFAULT 1 COMMENT 'Tieng "Ding!" / "Buzzer"',
  haptic_feedback  TINYINT(1) NOT NULL DEFAULT 1,
  animations       TINYINT(1) NOT NULL DEFAULT 1 COMMENT 'prefers-reduced-motion',
  theme            ENUM('system','light','dark') NOT NULL DEFAULT 'system',
  reminder_enabled TINYINT(1) NOT NULL DEFAULT 1,
  reminder_time    TIME NOT NULL DEFAULT '20:00:00' COMMENT 'Gio local cua user',
  updated_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  CONSTRAINT fk_settings_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- XÁC THỰC — tương thích trực tiếp với Auth.js (NextAuth) MySQL adapter
-- -----------------------------------------------------------------------------
CREATE TABLE auth_accounts (
  id                  BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id             BIGINT UNSIGNED NOT NULL,
  type                VARCHAR(32)  NOT NULL COMMENT 'oauth | email | credentials',
  provider            VARCHAR(64)  NOT NULL COMMENT 'google | facebook | github',
  provider_account_id VARCHAR(191) NOT NULL,
  refresh_token       TEXT NULL,
  access_token        TEXT NULL,
  expires_at          INT UNSIGNED NULL,
  token_type          VARCHAR(32)  NULL,
  scope               VARCHAR(255) NULL,
  id_token            TEXT NULL,
  created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_account_provider (provider, provider_account_id),
  KEY idx_account_user (user_id),
  CONSTRAINT fk_account_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE auth_sessions (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  session_token CHAR(64) NOT NULL COMMENT 'Luu HASH cua token, khong luu token goc',
  user_id       BIGINT UNSIGNED NOT NULL,
  expires_at    TIMESTAMP NOT NULL,
  ip_address    VARBINARY(16) NULL COMMENT 'INET6_ATON() — 16 byte thay vi 45 ky tu',
  user_agent    VARCHAR(255) NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_session_token (session_token),
  KEY idx_session_user (user_id),
  KEY idx_session_expires (expires_at) COMMENT 'Job don session het han',
  CONSTRAINT fk_session_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE auth_verification_tokens (
  identifier VARCHAR(255) NOT NULL COMMENT 'Email hoac user_id',
  token      CHAR(64) NOT NULL,
  purpose    ENUM('email_verify','password_reset','magic_link') NOT NULL DEFAULT 'email_verify',
  expires_at TIMESTAMP NOT NULL,
  PRIMARY KEY (identifier, token),
  KEY idx_vt_expires (expires_at)
) ENGINE=InnoDB;
