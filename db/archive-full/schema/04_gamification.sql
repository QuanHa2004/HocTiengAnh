-- =============================================================================
-- 04_gamification.sql — STREAK, NHIỆM VỤ, CỬA HÀNG, SỔ CÁI GEM, THÀNH TỰU
-- =============================================================================
USE `hoctienganh`;

-- -----------------------------------------------------------------------------
-- HOẠT ĐỘNG THEO NGÀY — nguồn sự thật của streak & lịch "ngọn lửa"
--
-- `activity_date` là ngày theo MÚI GIỜ CỦA USER, không phải UTC. Một người ở
-- Việt Nam học lúc 23:30 ngày 5/9 phải được tính cho ngày 5/9, dù UTC đã là 6/9.
-- Tầng app tính DATE(CONVERT_TZ(NOW(),'+00:00', users.timezone)) rồi ghi xuống.
--
-- PK (user_id, activity_date) cho phép lấy lịch 1 năm bằng đúng một range scan
-- 365 hàng liền kề — dựng heatmap streak gần như miễn phí.
-- -----------------------------------------------------------------------------
CREATE TABLE user_daily_activity (
  user_id            BIGINT UNSIGNED NOT NULL,
  activity_date      DATE NOT NULL COMMENT 'Ngay theo timezone cua user',
  xp_earned          SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  lessons_completed  SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  exercises_total    SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  exercises_correct  SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  time_spent_seconds MEDIUMINT UNSIGNED NOT NULL DEFAULT 0,
  goal_met           TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'xp_earned >= daily_xp_goal',
  streak_source      ENUM('earned','freeze','repair') NOT NULL DEFAULT 'earned'
                       COMMENT 'freeze = ngay duoc bao hiem streak cuu',
  PRIMARY KEY (user_id, activity_date),
  KEY idx_uda_date (activity_date) COMMENT 'Bao cao DAU theo ngay',
  CONSTRAINT fk_uda_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- CỬA HÀNG — vật phẩm mua bằng Gems
-- Hiệu ứng vật phẩm mã hoá bằng ENUM `effect` để logic nằm ở code, dữ liệu chỉ
-- khai báo. Thêm vật phẩm mới = INSERT một hàng, không cần migration.
-- -----------------------------------------------------------------------------
CREATE TABLE shop_items (
  id               SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code             VARCHAR(48) NOT NULL COMMENT 'refill_hearts, streak_freeze...',
  name             VARCHAR(100) NOT NULL,
  description      VARCHAR(255) NULL,
  category         ENUM('hearts','streak','boost','cosmetic') NOT NULL,
  effect           ENUM(
                     'refill_hearts',        -- Hoi day tim ngay
                     'streak_freeze',        -- Bao hiem streak (giu trong kho)
                     'unlimited_hearts_1d',  -- Tim vo han 24h
                     'xp_boost_15m',         -- Nhan doi XP 15 phut
                     'heart_slot_plus',      -- Tang max_hearts them 1
                     'streak_repair',        -- Mua lai streak da mat
                     'cosmetic'              -- Trang tri, khong anh huong choi
                   ) NOT NULL,
  price_gems       SMALLINT UNSIGNED NOT NULL,
  effect_value     SMALLINT UNSIGNED NOT NULL DEFAULT 1 COMMENT 'So luong/he so cua hieu ung',
  duration_seconds INT UNSIGNED NULL COMMENT 'NULL = dung mot lan, khong co thoi han',
  max_owned        TINYINT UNSIGNED NOT NULL DEFAULT 1 COMMENT 'Tran ton kho, VD streak_freeze toi da 2',
  icon_asset_id    BIGINT UNSIGNED NULL,
  position         SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  is_active        TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  UNIQUE KEY uk_shop_code (code),
  KEY idx_shop_active (is_active, position),
  CONSTRAINT fk_shop_icon FOREIGN KEY (icon_asset_id) REFERENCES media_assets (id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE user_inventory (
  user_id     BIGINT UNSIGNED NOT NULL,
  item_id     SMALLINT UNSIGNED NOT NULL,
  quantity    TINYINT UNSIGNED NOT NULL DEFAULT 0,
  expires_at  TIMESTAMP NULL COMMENT 'Voi vat pham co thoi han (tim vo han, x2 XP)',
  acquired_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, item_id),
  KEY idx_inv_expiring (expires_at) COMMENT 'Job don vat pham het han',
  CONSTRAINT fk_inv_user FOREIGN KEY (user_id) REFERENCES users (id)      ON DELETE CASCADE,
  CONSTRAINT fk_inv_item FOREIGN KEY (item_id) REFERENCES shop_items (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- SỔ CÁI GEM — mọi biến động số dư đều có một hàng ở đây
--
-- user_stats.gems là số dư đã tính sẵn (đọc nhanh); bảng này là sự thật kiểm
-- toán được. Có sổ cái thì: đối soát được khi số dư lệch, dựng lại được lịch sử
-- khi có bug, và điều tra được gian lận.
--
-- `idempotency_key` UNIQUE chặn cộng/trừ trùng khi client retry — bắt buộc với
-- mọi thứ liên quan tới tiền tệ trong game.
-- -----------------------------------------------------------------------------
CREATE TABLE gem_transactions (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id         BIGINT UNSIGNED NOT NULL,
  amount          INT NOT NULL COMMENT 'Duong = cong, am = tru',
  balance_after   INT UNSIGNED NOT NULL COMMENT 'Snapshot so du sau giao dich',
  reason          ENUM(
                    'lesson_complete','streak_milestone','level_up','quest_reward',
                    'league_reward','achievement','daily_chest','purchase_item',
                    'iap_topup','admin_adjust','refund'
                  ) NOT NULL,
  ref_type        VARCHAR(32) NULL COMMENT 'session | quest | shop_item | league_cohort',
  ref_id          BIGINT UNSIGNED NULL,
  idempotency_key VARCHAR(64) NOT NULL,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_gem_idem (idempotency_key),
  KEY idx_gem_user_time (user_id, created_at DESC),
  KEY idx_gem_reason (reason, created_at) COMMENT 'Phan tich kinh te game',
  CONSTRAINT fk_gem_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- Nhật ký TIM — vì sao mất/được tim. Nhẹ hơn sổ cái gem (không cần balance).
-- Hữu ích để trả lời khiếu nại "sao tôi tự nhiên hết tim".
-- -----------------------------------------------------------------------------
CREATE TABLE heart_events (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id    BIGINT UNSIGNED NOT NULL,
  delta      TINYINT NOT NULL COMMENT '-1 khi sai, +N khi hoi',
  hearts_after TINYINT UNSIGNED NOT NULL,
  reason     ENUM('wrong_answer','regen','purchase','practice_reward','ad_reward','plus_unlimited','admin')
               NOT NULL,
  session_id BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_he_user_time (user_id, created_at DESC),
  CONSTRAINT fk_he_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- NHIỆM VỤ HẰNG NGÀY
-- `quest_templates` khai báo nhiệm vụ; mỗi ngày một job (hoặc lazy khi user mở
-- app lần đầu trong ngày) bốc ngẫu nhiên 3 mẫu theo `weight` và ghi vào
-- `user_quests`. Chỉ tạo hàng cho user CÓ vào app -> không phình dữ liệu.
-- -----------------------------------------------------------------------------
CREATE TABLE quest_templates (
  id            SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code          VARCHAR(48) NOT NULL,
  scope         ENUM('daily','weekly','monthly') NOT NULL DEFAULT 'daily',
  title         VARCHAR(150) NOT NULL COMMENT 'VD: Dat 30 XP hom nay',
  metric        ENUM(
                  'xp_earned','lessons_completed','perfect_lessons','correct_streak',
                  'time_spent_minutes','listening_correct','speaking_correct',
                  'review_completed','mistakes_fixed'
                ) NOT NULL,
  target_value  SMALLINT UNSIGNED NOT NULL,
  reward_type   ENUM('gems','xp','heart','streak_freeze') NOT NULL DEFAULT 'gems',
  reward_amount SMALLINT UNSIGNED NOT NULL DEFAULT 10,
  icon_asset_id BIGINT UNSIGNED NULL,
  weight        TINYINT UNSIGNED NOT NULL DEFAULT 10 COMMENT 'Trong so khi boc ngau nhien',
  min_level     SMALLINT UNSIGNED NOT NULL DEFAULT 1 COMMENT 'Khong giao quest kho cho nguoi moi',
  is_active     TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  UNIQUE KEY uk_quest_code (code),
  KEY idx_quest_pick (is_active, scope, min_level)
) ENGINE=InnoDB;

CREATE TABLE user_quests (
  user_id       BIGINT UNSIGNED NOT NULL,
  quest_date    DATE NOT NULL COMMENT 'Ngay theo timezone user; voi weekly la ngay dau tuan',
  template_id   SMALLINT UNSIGNED NOT NULL,
  scope         ENUM('daily','weekly','monthly') NOT NULL DEFAULT 'daily',
  target_value  SMALLINT UNSIGNED NOT NULL COMMENT 'Chup lai tu template phong khi template doi sau nay',
  progress      SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  reward_type   ENUM('gems','xp','heart','streak_freeze') NOT NULL,
  reward_amount SMALLINT UNSIGNED NOT NULL,
  completed_at  TIMESTAMP NULL,
  claimed_at    TIMESTAMP NULL COMMENT 'NULL = da xong nhung chua bam nhan thuong',
  PRIMARY KEY (user_id, quest_date, template_id),
  KEY idx_uq_unclaimed (user_id, claimed_at) COMMENT 'Cham do tren icon ruong qua',
  CONSTRAINT fk_uq_user     FOREIGN KEY (user_id)     REFERENCES users (id)           ON DELETE CASCADE,
  CONSTRAINT fk_uq_template FOREIGN KEY (template_id) REFERENCES quest_templates (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- THÀNH TỰU nhiều bậc (VD: "Lửa cháy": 3/7/14/30/100/365 ngày streak)
-- Tách `achievement_tiers` thay vì nhét mảng ngưỡng vào JSON để truy vấn
-- "user sắp đạt bậc nào" bằng SQL thuần.
-- -----------------------------------------------------------------------------
CREATE TABLE achievements (
  id          SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code        VARCHAR(48) NOT NULL,
  name        VARCHAR(100) NOT NULL,
  description VARCHAR(255) NULL,
  metric      ENUM('total_xp','current_streak','lessons_completed','perfect_lessons',
                   'words_learned','league_top3','friends_count','listening_correct')
                NOT NULL,
  icon_asset_id BIGINT UNSIGNED NULL,
  position    SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  is_active   TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  UNIQUE KEY uk_ach_code (code)
) ENGINE=InnoDB;

CREATE TABLE achievement_tiers (
  achievement_id SMALLINT UNSIGNED NOT NULL,
  tier           TINYINT UNSIGNED NOT NULL COMMENT '1..N',
  threshold      INT UNSIGNED NOT NULL,
  reward_gems    SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  badge_asset_id BIGINT UNSIGNED NULL,
  PRIMARY KEY (achievement_id, tier),
  CONSTRAINT fk_at_ach FOREIGN KEY (achievement_id) REFERENCES achievements (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE user_achievements (
  user_id        BIGINT UNSIGNED NOT NULL,
  achievement_id SMALLINT UNSIGNED NOT NULL,
  tier           TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Bac cao nhat da dat, 0 = chua dat bac nao',
  progress       INT UNSIGNED NOT NULL DEFAULT 0,
  unlocked_at    TIMESTAMP NULL COMMENT 'Thoi diem dat bac hien tai',
  PRIMARY KEY (user_id, achievement_id),
  CONSTRAINT fk_ua_user FOREIGN KEY (user_id)        REFERENCES users (id)        ON DELETE CASCADE,
  CONSTRAINT fk_ua_ach  FOREIGN KEY (achievement_id) REFERENCES achievements (id) ON DELETE CASCADE
) ENGINE=InnoDB;
