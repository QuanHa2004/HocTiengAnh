-- =============================================================================
-- 01_content.sql — NỘI DUNG HỌC (read-heavy, gần như chỉ đọc)
-- Toàn bộ nhóm bảng này đọc nhiều - ghi cực ít => cache thoải mái ở Next.js
-- (unstable_cache / ISR) và Redis. Không đặt cột đếm biến động vào đây.
-- Cây: languages -> courses -> sections -> units -> lessons -> lesson_exercises
--                                                                -> exercises
-- =============================================================================
USE `hoctienganh`;

-- -----------------------------------------------------------------------------
-- Ngôn ngữ
-- -----------------------------------------------------------------------------
CREATE TABLE languages (
  id           SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code         VARCHAR(10)  NOT NULL COMMENT 'BCP-47: en, en-US, vi',
  name         VARCHAR(64)  NOT NULL COMMENT 'Ten hien thi: English',
  native_name  VARCHAR(64)  NOT NULL COMMENT 'Ten ban ngu: Tieng Anh',
  flag_emoji   VARCHAR(16)  NULL     COMMENT 'Co hien thi o sticky header',
  is_active    TINYINT(1)   NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  UNIQUE KEY uk_languages_code (code)
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- Kho media (ảnh minh hoạ, audio đọc câu, audio chậm 0.5x, mascot lottie)
-- Tách bảng để: (1) đổi CDN chỉ sửa 1 chỗ, (2) khử trùng lặp bằng checksum,
-- (3) không nhét URL 512 ký tự lặp lại trong hàng chục nghìn hàng exercise.
-- -----------------------------------------------------------------------------
CREATE TABLE media_assets (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  kind         ENUM('image','audio','video','lottie','svg') NOT NULL,
  storage_key  VARCHAR(255) NOT NULL COMMENT 'Key tren S3/R2, KHONG chua domain',
  mime_type    VARCHAR(64)  NOT NULL,
  bytes        INT UNSIGNED NULL,
  duration_ms  INT UNSIGNED NULL COMMENT 'Chi cho audio/video',
  width        SMALLINT UNSIGNED NULL,
  height       SMALLINT UNSIGNED NULL,
  alt_text     VARCHAR(255) NULL COMMENT 'a11y + fallback khi anh loi',
  checksum     CHAR(64)     NULL COMMENT 'SHA-256 de khu trung lap khi upload',
  created_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_media_storage_key (storage_key),
  UNIQUE KEY uk_media_checksum (checksum),
  KEY idx_media_kind (kind)
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- Khoá học: cặp (ngôn ngữ giao diện -> ngôn ngữ học). VD: vi -> en
-- -----------------------------------------------------------------------------
CREATE TABLE courses (
  id                   SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug                 VARCHAR(64)  NOT NULL COMMENT 'vi-en-basic',
  from_language_id     SMALLINT UNSIGNED NOT NULL COMMENT 'Ngon ngu me de cua hoc vien',
  learning_language_id SMALLINT UNSIGNED NOT NULL COMMENT 'Ngon ngu dang hoc',
  title                VARCHAR(120) NOT NULL,
  description          VARCHAR(500) NULL,
  cefr_min             ENUM('A1','A2','B1','B2','C1','C2') NOT NULL DEFAULT 'A1',
  cefr_max             ENUM('A1','A2','B1','B2','C1','C2') NOT NULL DEFAULT 'B1',
  icon_asset_id        BIGINT UNSIGNED NULL,
  status               ENUM('draft','published','archived') NOT NULL DEFAULT 'draft',
  content_version      INT UNSIGNED NOT NULL DEFAULT 1 COMMENT 'Tang moi lan publish -> dung lam cache key phia client',
  position             SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  created_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_courses_slug (slug),
  KEY idx_courses_published (status, position),
  KEY idx_courses_pair (from_language_id, learning_language_id),
  CONSTRAINT fk_courses_from_lang  FOREIGN KEY (from_language_id)     REFERENCES languages (id),
  CONSTRAINT fk_courses_learn_lang FOREIGN KEY (learning_language_id) REFERENCES languages (id),
  CONSTRAINT fk_courses_icon       FOREIGN KEY (icon_asset_id)        REFERENCES media_assets (id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- Chặng (Section) — nhóm màu lớn trên learning path, VD "Section 1: Cơ bản"
-- -----------------------------------------------------------------------------
CREATE TABLE sections (
  id           SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  course_id    SMALLINT UNSIGNED NOT NULL,
  position     SMALLINT UNSIGNED NOT NULL COMMENT 'Thu tu tren path, bat dau tu 1',
  title        VARCHAR(120) NOT NULL,
  subtitle     VARCHAR(200) NULL,
  cefr_level   ENUM('A1','A2','B1','B2','C1','C2') NOT NULL DEFAULT 'A1',
  color_hex    CHAR(7) NOT NULL DEFAULT '#58CC02' COMMENT 'Mau chu dao cua chang',
  is_published TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uk_sections_course_pos (course_id, position),
  CONSTRAINT fk_sections_course FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- Unit — khối bài học có header màu riêng trên path
-- -----------------------------------------------------------------------------
CREATE TABLE units (
  id             SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  course_id      SMALLINT UNSIGNED NOT NULL COMMENT 'Phi chuan hoa tu sections de loc theo course khong can join',
  section_id     SMALLINT UNSIGNED NOT NULL,
  position       SMALLINT UNSIGNED NOT NULL,
  title          VARCHAR(120) NOT NULL COMMENT 'VD: Chao hoi',
  description    VARCHAR(255) NULL COMMENT 'VD: Hoc cach gioi thieu ban than',
  color_hex      CHAR(7) NOT NULL DEFAULT '#58CC02',
  icon_asset_id  BIGINT UNSIGNED NULL,
  unit_type      ENUM('normal','checkpoint','story','review') NOT NULL DEFAULT 'normal',
  lesson_count   SMALLINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Cache so node con, cap nhat khi publish',
  is_published   TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uk_units_section_pos (section_id, position),
  -- Index phủ cho truy vấn dựng cả learning path của 1 course theo đúng thứ tự
  KEY idx_units_course_order (course_id, is_published, section_id, position),
  CONSTRAINT fk_units_course  FOREIGN KEY (course_id)     REFERENCES courses (id)  ON DELETE CASCADE,
  CONSTRAINT fk_units_section FOREIGN KEY (section_id)    REFERENCES sections (id) ON DELETE CASCADE,
  CONSTRAINT fk_units_icon    FOREIGN KEY (icon_asset_id) REFERENCES media_assets (id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- Lesson — MỘT NODE tròn trên đường zigzag ở /learn
-- -----------------------------------------------------------------------------
CREATE TABLE lessons (
  id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  course_id        SMALLINT UNSIGNED NOT NULL COMMENT 'Phi chuan hoa: moi truy van on tap deu loc theo course',
  unit_id          SMALLINT UNSIGNED NOT NULL,
  position         SMALLINT UNSIGNED NOT NULL,
  title            VARCHAR(120) NULL COMMENT 'NULL = dung "Bai {position}"',
  lesson_type      ENUM('lesson','practice','story','checkpoint','unit_test','legendary')
                     NOT NULL DEFAULT 'lesson',
  exercise_count   TINYINT UNSIGNED NOT NULL DEFAULT 10 COMMENT 'So cau boc ra moi luot hoc',
  xp_reward        TINYINT UNSIGNED NOT NULL DEFAULT 10 COMMENT '10-20 XP',
  gem_reward       TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Thuong chi checkpoint moi thuong gem',
  max_crowns       TINYINT UNSIGNED NOT NULL DEFAULT 1 COMMENT '>1 neu cho cay lai node de len vuong mien',
  -- Điều kiện mở khoá: NULL = mở khi node liền trước hoàn thành.
  unlock_rule      JSON NULL COMMENT '{"type":"xp","value":100} hoac {"type":"lesson","ids":[12]}',
  is_published     TINYINT(1) NOT NULL DEFAULT 0,
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_lessons_unit_pos (unit_id, position),
  KEY idx_lessons_course (course_id, is_published),
  CONSTRAINT fk_lessons_course FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE CASCADE,
  CONSTRAINT fk_lessons_unit   FOREIGN KEY (unit_id)   REFERENCES units (id)   ON DELETE CASCADE
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- Từ vựng — thực thể độc lập, KHÔNG nhét vào exercise.
-- Lý do: 1 từ xuất hiện ở nhiều câu hỏi; cần theo dõi độ thành thạo theo TỪ
-- (bảng user_vocabulary) để sinh bài ôn tập hồi tim.
-- -----------------------------------------------------------------------------
CREATE TABLE vocabulary (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  course_id       SMALLINT UNSIGNED NOT NULL,
  word            VARCHAR(100) NOT NULL COMMENT 'Tu/cum o ngon ngu dang hoc',
  part_of_speech  ENUM('noun','verb','adj','adv','pron','prep','conj','interj','phrase','other')
                    NOT NULL DEFAULT 'other',
  meaning         VARCHAR(255) NOT NULL COMMENT 'Nghia o ngon ngu me de',
  ipa             VARCHAR(100) NULL,
  example_source  VARCHAR(255) NULL COMMENT 'Cau vi du tieng Anh',
  example_target  VARCHAR(255) NULL COMMENT 'Ban dich cau vi du',
  audio_asset_id  BIGINT UNSIGNED NULL,
  image_asset_id  BIGINT UNSIGNED NULL COMMENT 'Dung cho dang bai chon anh',
  cefr_level      ENUM('A1','A2','B1','B2','C1','C2') NOT NULL DEFAULT 'A1',
  frequency_rank  MEDIUMINT UNSIGNED NULL COMMENT 'Thu hang tan suat, dung xep do kho',
  PRIMARY KEY (id),
  UNIQUE KEY uk_vocab_course_word (course_id, word, part_of_speech),
  KEY idx_vocab_course_level (course_id, cefr_level),
  CONSTRAINT fk_vocab_course FOREIGN KEY (course_id)      REFERENCES courses (id) ON DELETE CASCADE,
  CONSTRAINT fk_vocab_audio  FOREIGN KEY (audio_asset_id) REFERENCES media_assets (id) ON DELETE SET NULL,
  CONSTRAINT fk_vocab_image  FOREIGN KEY (image_asset_id) REFERENCES media_assets (id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- EXERCISES — kho câu hỏi dùng chung (KHÔNG gắn cứng vào 1 lesson)
--
-- Quyết định thiết kế quan trọng nhất của schema này:
--   Câu hỏi là một POOL của cả khoá học, gắn vào lesson qua bảng nối
--   `lesson_exercises`. Nhờ vậy cùng một câu hỏi được tái sử dụng cho bài học
--   chính, bài luyện tập hồi tim và bài ôn "lỗi sai" mà không nhân bản dữ liệu;
--   thống kê "câu này bao nhiêu % người sai" vẫn gom về đúng 1 hàng.
--
-- Phần chung của mọi dạng bài -> cột thật (lọc/sắp xếp được).
-- Phần riêng theo dạng bài    -> `config` JSON (không bao giờ dùng trong WHERE).
-- Các lựa chọn/thẻ từ         -> bảng con `exercise_options` (cần thứ tự + đếm).
-- -----------------------------------------------------------------------------
CREATE TABLE exercises (
  id                  BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  course_id           SMALLINT UNSIGNED NOT NULL,
  type                ENUM(
                        'word_bank',         -- Xep tu thanh cau (chips/bubbles)
                        'matching_pairs',    -- Noi cap tu 2 cot
                        'audio_dictation',   -- Nghe chep chinh ta (co nut 0.5x)
                        'picture_selection', -- Chon anh dung trong 4 anh
                        'fill_blank',        -- Dien tu vao cho trong
                        'translate_text',    -- Dich tu do (go)
                        'multiple_choice',   -- Trac nghiem chu thuan
                        'listen_tap',        -- Nghe roi chon the tu
                        'speak'              -- Noi (Web Speech API), mo rong sau
                      ) NOT NULL,
  prompt_text         VARCHAR(500) NULL COMMENT 'De bai hoac cau nguon',
  prompt_translation  VARCHAR(500) NULL COMMENT 'Ban dich tham chieu hien khi sai',
  instruction         VARCHAR(150) NULL COMMENT 'Ghi de dong huong dan mac dinh cua dang bai',
  audio_asset_id      BIGINT UNSIGNED NULL COMMENT 'Audio toc do thuong',
  slow_audio_asset_id BIGINT UNSIGNED NULL COMMENT 'Audio 0.5x cho nut nghe cham',
  image_asset_id      BIGINT UNSIGNED NULL,
  correct_answer      VARCHAR(500) NULL COMMENT 'Dap an chuan dang chuoi; NULL neu dap an nam o exercise_options',
  answer_alternatives JSON NULL COMMENT 'Mang cac bien the chap nhan duoc',
  grader              ENUM('exact','normalized','token_order','set_match','choice')
                        NOT NULL DEFAULT 'normalized'
                        COMMENT 'normalized = bo hoa/thuong + dau cau truoc khi so sanh',
  explanation         VARCHAR(500) NULL COMMENT 'Hien o footer do khi tra loi sai',
  difficulty          TINYINT UNSIGNED NOT NULL DEFAULT 2 COMMENT '1..5, dung chon cau cho bai on',
  xp_reward           TINYINT UNSIGNED NOT NULL DEFAULT 1,
  config              JSON NULL COMMENT 'Tuy dang bai: blankIndex, pairCount, allowSlowAudio...',
  -- Thống kê tổng hợp, cập nhật bằng job định kỳ (KHÔNG cập nhật realtime để
  -- tránh hotspot ghi trên hàng nội dung được nhiều người đọc cùng lúc)
  stat_attempts       INT UNSIGNED NOT NULL DEFAULT 0,
  stat_correct        INT UNSIGNED NOT NULL DEFAULT 0,
  is_active           TINYINT(1) NOT NULL DEFAULT 1,
  created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_ex_course_type (course_id, type, is_active),
  KEY idx_ex_course_diff (course_id, difficulty, is_active) COMMENT 'Boc cau cho bai luyen tap theo do kho',
  CONSTRAINT fk_ex_course FOREIGN KEY (course_id)           REFERENCES courses (id) ON DELETE CASCADE,
  CONSTRAINT fk_ex_audio  FOREIGN KEY (audio_asset_id)      REFERENCES media_assets (id) ON DELETE SET NULL,
  CONSTRAINT fk_ex_saudio FOREIGN KEY (slow_audio_asset_id) REFERENCES media_assets (id) ON DELETE SET NULL,
  CONSTRAINT fk_ex_image  FOREIGN KEY (image_asset_id)      REFERENCES media_assets (id) ON DELETE SET NULL,
  CONSTRAINT ck_ex_difficulty CHECK (difficulty BETWEEN 1 AND 5)
) ENGINE=InnoDB;

-- Bảng nối lesson <-> exercise (một câu hỏi có thể thuộc nhiều bài)
CREATE TABLE lesson_exercises (
  lesson_id    INT UNSIGNED NOT NULL,
  position     SMALLINT UNSIGNED NOT NULL COMMENT 'Thu tu xuat hien trong bai',
  exercise_id  BIGINT UNSIGNED NOT NULL,
  is_required  TINYINT(1) NOT NULL DEFAULT 1 COMMENT '0 = cau trong pool du bi, boc ngau nhien',
  PRIMARY KEY (lesson_id, position),
  UNIQUE KEY uk_le_lesson_ex (lesson_id, exercise_id),
  KEY idx_le_exercise (exercise_id),
  CONSTRAINT fk_le_lesson   FOREIGN KEY (lesson_id)   REFERENCES lessons (id)   ON DELETE CASCADE,
  CONSTRAINT fk_le_exercise FOREIGN KEY (exercise_id) REFERENCES exercises (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- Lựa chọn / thẻ từ / cặp nối của câu hỏi
-- Một bảng phục vụ mọi dạng bài, phân biệt bằng cột `role`:
--   choice      : đáp án trắc nghiệm, ảnh trong picture_selection, từ cho fill_blank
--   token       : thẻ từ ĐÚNG trong word_bank (position = thứ tự đúng trong câu)
--   distractor  : thẻ từ nhiễu trong word_bank (không thuộc đáp án)
--   pair_left   : ô cột trái của matching_pairs (tiếng Anh)
--   pair_right  : ô cột phải của matching_pairs (nghĩa tiếng Việt)
-- Hai hàng pair_left/pair_right cùng `pair_key` tạo thành một cặp đúng.
-- -----------------------------------------------------------------------------
CREATE TABLE exercise_options (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  exercise_id     BIGINT UNSIGNED NOT NULL,
  position        SMALLINT UNSIGNED NOT NULL,
  role            ENUM('choice','token','distractor','pair_left','pair_right')
                    NOT NULL DEFAULT 'choice',
  pair_key        VARCHAR(32) NULL COMMENT 'Chi dung cho matching_pairs',
  label           VARCHAR(255) NULL COMMENT 'Chu hien thi tren chip/the',
  sublabel        VARCHAR(255) NULL COMMENT 'Chu phu (nghia) duoi anh',
  image_asset_id  BIGINT UNSIGNED NULL,
  audio_asset_id  BIGINT UNSIGNED NULL,
  is_correct      TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uk_eo_ex_pos (exercise_id, position),
  KEY idx_eo_ex_role (exercise_id, role, position),
  CONSTRAINT fk_eo_exercise FOREIGN KEY (exercise_id)    REFERENCES exercises (id) ON DELETE CASCADE,
  CONSTRAINT fk_eo_image    FOREIGN KEY (image_asset_id) REFERENCES media_assets (id) ON DELETE SET NULL,
  CONSTRAINT fk_eo_audio    FOREIGN KEY (audio_asset_id) REFERENCES media_assets (id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Câu hỏi này kiểm tra những từ vựng nào -> dùng để cập nhật SRS sau mỗi lượt trả lời
CREATE TABLE exercise_vocabulary (
  exercise_id   BIGINT UNSIGNED NOT NULL,
  vocabulary_id INT UNSIGNED NOT NULL,
  is_primary    TINYINT(1) NOT NULL DEFAULT 1 COMMENT '1 = tu trong tam cua cau',
  PRIMARY KEY (exercise_id, vocabulary_id),
  KEY idx_ev_vocab (vocabulary_id),
  CONSTRAINT fk_ev_exercise FOREIGN KEY (exercise_id)   REFERENCES exercises (id)  ON DELETE CASCADE,
  CONSTRAINT fk_ev_vocab    FOREIGN KEY (vocabulary_id) REFERENCES vocabulary (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Ghi chú ngữ pháp hiển thị trước khi vào unit ("Tips")
CREATE TABLE unit_notes (
  id       INT UNSIGNED NOT NULL AUTO_INCREMENT,
  unit_id  SMALLINT UNSIGNED NOT NULL,
  position SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  title    VARCHAR(150) NOT NULL,
  body_md  MEDIUMTEXT NOT NULL COMMENT 'Markdown, render phia server',
  PRIMARY KEY (id),
  UNIQUE KEY uk_un_unit_pos (unit_id, position),
  CONSTRAINT fk_un_unit FOREIGN KEY (unit_id) REFERENCES units (id) ON DELETE CASCADE
) ENGINE=InnoDB;
