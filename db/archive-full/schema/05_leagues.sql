-- =============================================================================
-- 05_leagues.sql — GIẢI ĐẤU / BẢNG XẾP HẠNG TUẦN
--
-- Mô hình 3 tầng: leagues (hạng) -> league_cohorts (một "phòng" 30 người của
-- một tuần cụ thể) -> league_members (một người trong phòng đó).
--
-- Vì sao phải có `cohort` chứ không xếp hạng thẳng theo weekly_xp toàn hệ thống:
--   Duolingo xếp 30 người vào một bảng. Nếu chỉ ORDER BY weekly_xp trên toàn bộ
--   user thì với 100k user, mỗi lần mở /leaderboard là một filesort khổng lồ.
--   Có cohort thì truy vấn luôn là: lọc 30 hàng theo cohort_id rồi sắp xếp —
--   chi phí cố định, không phụ thuộc tổng số user.
--
-- Không lưu XP tuần bằng SUM(lesson_sessions.xp): cộng dồn thẳng vào
-- league_members.xp trong cùng transaction hoàn thành bài. Leaderboard trở
-- thành một index range scan 30 hàng — đọc được vài nghìn lần/giây.
-- =============================================================================
USE `hoctienganh`;

CREATE TABLE leagues (
  id              TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
  tier            TINYINT UNSIGNED NOT NULL COMMENT '1 = Dong ... 10 = Kim Cuong',
  code            VARCHAR(32) NOT NULL,
  name            VARCHAR(64) NOT NULL COMMENT 'Dong, Bac, Vang, Kim Cuong...',
  color_hex       CHAR(7) NOT NULL DEFAULT '#CD7F32',
  icon_asset_id   BIGINT UNSIGNED NULL,
  cohort_size     TINYINT UNSIGNED NOT NULL DEFAULT 30 COMMENT 'So nguoi moi bang dau',
  promote_count   TINYINT UNSIGNED NOT NULL DEFAULT 5 COMMENT 'Top 5 thang hang',
  demote_count    TINYINT UNSIGNED NOT NULL DEFAULT 5 COMMENT '5 cuoi bang tut hang',
  reward_gems_1st SMALLINT UNSIGNED NOT NULL DEFAULT 50,
  reward_gems_2nd SMALLINT UNSIGNED NOT NULL DEFAULT 30,
  reward_gems_3rd SMALLINT UNSIGNED NOT NULL DEFAULT 20,
  PRIMARY KEY (id),
  UNIQUE KEY uk_league_tier (tier),
  UNIQUE KEY uk_league_code (code),
  CONSTRAINT fk_league_icon FOREIGN KEY (icon_asset_id) REFERENCES media_assets (id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- Một "phòng" thi đấu: 30 người, cùng hạng, cùng tuần.
-- `member_count` để tìm phòng còn chỗ mà không cần COUNT(*).
-- -----------------------------------------------------------------------------
CREATE TABLE league_cohorts (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  league_id    TINYINT UNSIGNED NOT NULL,
  period_start DATE NOT NULL COMMENT 'Thu Hai cua tuan thi dau (UTC)',
  period_end   DATE NOT NULL COMMENT 'Chu Nhat — thoi diem chot va reset',
  member_count TINYINT UNSIGNED NOT NULL DEFAULT 0,
  status       ENUM('open','full','closed') NOT NULL DEFAULT 'open'
                 COMMENT 'open = con nhan nguoi moi',
  finalized_at TIMESTAMP NULL COMMENT 'Thoi diem job chot bang chay xong',
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  -- Index tim phong con cho: WHERE league_id=? AND period_start=? AND status='open'
  KEY idx_cohort_open (league_id, period_start, status, member_count),
  KEY idx_cohort_finalize (period_end, status) COMMENT 'Job chot giai toi Chu Nhat',
  CONSTRAINT fk_cohort_league FOREIGN KEY (league_id) REFERENCES leagues (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- Một người trong một phòng.
--
-- Index idx_lm_board là index PHỦ (covering) cho truy vấn bảng xếp hạng:
--   SELECT user_id, xp FROM league_members
--    WHERE cohort_id = ? ORDER BY xp DESC, joined_at ASC LIMIT 30;
-- MySQL đọc thẳng từ index, không cần chạm clustered index, không filesort.
-- joined_at làm tie-breaker để thứ hạng ổn định khi bằng điểm.
-- -----------------------------------------------------------------------------
CREATE TABLE league_members (
  cohort_id   BIGINT UNSIGNED NOT NULL,
  user_id     BIGINT UNSIGNED NOT NULL,
  xp          INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'XP kiem duoc trong tuan nay',
  joined_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  final_rank  SMALLINT UNSIGNED NULL COMMENT 'Chi dien khi chot bang',
  result      ENUM('promoted','stayed','demoted') NULL,
  reward_gems SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (cohort_id, user_id),
  UNIQUE KEY uk_lm_user_cohort (user_id, cohort_id) COMMENT 'Mot nguoi chi o mot phong moi tuan',
  KEY idx_lm_board (cohort_id, xp DESC, joined_at),
  CONSTRAINT fk_lm_cohort FOREIGN KEY (cohort_id) REFERENCES league_cohorts (id) ON DELETE CASCADE,
  CONSTRAINT fk_lm_user   FOREIGN KEY (user_id)   REFERENCES users (id)          ON DELETE CASCADE
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- Hạng hiện tại của user (1 hàng/người) — tránh phải truy ngược cohort mỗi lần
-- render header. Cập nhật khi job chốt giải chạy.
-- -----------------------------------------------------------------------------
CREATE TABLE user_league_state (
  user_id           BIGINT UNSIGNED NOT NULL,
  league_id         TINYINT UNSIGNED NOT NULL DEFAULT 1,
  current_cohort_id BIGINT UNSIGNED NULL,
  weeks_in_league   SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  best_league_id    TINYINT UNSIGNED NOT NULL DEFAULT 1,
  top3_finishes     SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  updated_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  KEY idx_uls_league (league_id),
  CONSTRAINT fk_uls_user   FOREIGN KEY (user_id)           REFERENCES users (id)          ON DELETE CASCADE,
  CONSTRAINT fk_uls_league FOREIGN KEY (league_id)         REFERENCES leagues (id),
  CONSTRAINT fk_uls_cohort FOREIGN KEY (current_cohort_id) REFERENCES league_cohorts (id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- Thông báo trong app (thăng hạng, bạn bè vượt mặt, nhắc streak sắp mất)
-- -----------------------------------------------------------------------------
CREATE TABLE notifications (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id    BIGINT UNSIGNED NOT NULL,
  type       ENUM('streak_reminder','streak_lost','league_promoted','league_demoted',
                  'friend_passed','friend_joined','quest_ready','achievement','system')
               NOT NULL,
  title      VARCHAR(150) NOT NULL,
  body       VARCHAR(500) NULL,
  payload    JSON NULL COMMENT 'Du lieu deep-link: {"cohortId":123}',
  read_at    TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_notif_inbox (user_id, read_at, created_at DESC),
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE push_tokens (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id    BIGINT UNSIGNED NOT NULL,
  platform   ENUM('web','ios','android') NOT NULL DEFAULT 'web',
  token      VARCHAR(512) NOT NULL,
  token_hash CHAR(64) AS (SHA2(token, 256)) STORED COMMENT 'Cot sinh de UNIQUE tren token dai',
  is_active  TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_push_token (token_hash),
  KEY idx_push_user (user_id, is_active),
  CONSTRAINT fk_push_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;
