-- =============================================================================
-- 01_content.sql — NỘI DUNG HỌC (9 bảng)
-- Nhóm bảng này đọc nhiều - ghi cực ít => cache thoải mái ở Next.js
-- (unstable_cache / ISR). Không đặt cột đếm biến động vào đây.
-- Cây: languages -> courses -> sections -> units -> lessons -> lesson_exercises
--                                                                -> exercises
-- =============================================================================
USE `hoctienganh`;
-- Mỗi file tự khai báo bảng mã: client `mysql` không phải lúc nào cũng mặc định utf8mb4
-- (trong Docker là latin1), và mỗi file chạy trên một kết nối riêng.
SET NAMES utf8mb4;

-- -----------------------------------------------------------------------------
-- Ngôn ngữ
-- -----------------------------------------------------------------------------
CREATE TABLE languages (
  id           SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code         VARCHAR(10)  NOT NULL COMMENT 'BCP-47: en, vi',
  name         VARCHAR(64)  NOT NULL COMMENT 'Ten hien thi: English',
  native_name  VARCHAR(64)  NOT NULL COMMENT 'Ten ban ngu: Tieng Anh',
  flag_emoji   VARCHAR(16)  NULL     COMMENT 'Co hien thi o sticky header',
  is_active    TINYINT(1)   NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  UNIQUE KEY uk_languages_code (code)
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- Kho media (ảnh minh hoạ cho dạng chọn ảnh, audio phát âm từ)
-- Tách bảng để: (1) đổi CDN chỉ sửa 1 chỗ, (2) khử trùng lặp bằng checksum,
-- (3) không nhét URL dài lặp lại trong hàng nghìn hàng exercise_options.
-- -----------------------------------------------------------------------------
CREATE TABLE media_assets (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  kind         ENUM('image','audio','svg','lottie') NOT NULL,
  storage_key  VARCHAR(255) NOT NULL COMMENT 'Key tren S3/R2/public, KHONG chua domain',
  mime_type    VARCHAR(64)  NOT NULL,
  bytes        INT UNSIGNED NULL,
  duration_ms  INT UNSIGNED NULL COMMENT 'Chi cho audio',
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
  icon_asset_id        BIGINT UNSIGNED NULL,
  status               ENUM('draft','published','archived') NOT NULL DEFAULT 'draft',
  content_version      INT UNSIGNED NOT NULL DEFAULT 1
                         COMMENT 'Tang moi lan publish -> dung lam cache key phia client',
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
-- Chặng (Section) — nhóm màu lớn trên learning path
-- -----------------------------------------------------------------------------
CREATE TABLE sections (
  id           SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  course_id    SMALLINT UNSIGNED NOT NULL,
  position     SMALLINT UNSIGNED NOT NULL COMMENT 'Thu tu tren path, bat dau tu 1',
  title        VARCHAR(120) NOT NULL,
  subtitle     VARCHAR(200) NULL,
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
  course_id      SMALLINT UNSIGNED NOT NULL COMMENT 'Phi chuan hoa tu sections de loc khong can join',
  section_id     SMALLINT UNSIGNED NOT NULL,
  position       SMALLINT UNSIGNED NOT NULL,
  title          VARCHAR(120) NOT NULL COMMENT 'VD: Chao hoi',
  description    VARCHAR(255) NULL COMMENT 'VD: Hoc cach gioi thieu ban than',
  color_hex      CHAR(7) NOT NULL DEFAULT '#58CC02',
  icon_asset_id  BIGINT UNSIGNED NULL,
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
  course_id        SMALLINT UNSIGNED NOT NULL COMMENT 'Phi chuan hoa: bai luyen tap loc theo course',
  unit_id          SMALLINT UNSIGNED NOT NULL,
  position         SMALLINT UNSIGNED NOT NULL,
  title            VARCHAR(120) NULL COMMENT 'NULL = dung "Bai {position}"',
  lesson_type      ENUM('lesson','unit_test') NOT NULL DEFAULT 'lesson',
  exercise_count   TINYINT UNSIGNED NOT NULL DEFAULT 10 COMMENT 'So cau moi luot hoc',
  xp_reward        TINYINT UNSIGNED NOT NULL DEFAULT 10 COMMENT '10-20 XP',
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
-- EXERCISES — kho câu hỏi dùng chung (KHÔNG gắn cứng vào 1 lesson)
--
-- Quyết định thiết kế quan trọng nhất của schema này:
--   Câu hỏi là một POOL của cả khoá học, gắn vào lesson qua bảng nối
--   `lesson_exercises`. Nhờ vậy cùng một câu hỏi được tái sử dụng cho bài học
--   chính, bài kiểm tra unit và bài LUYỆN TẬP HỒI TIM mà không nhân bản dữ
--   liệu; thống kê "câu này bao nhiêu % người sai" vẫn gom về đúng 1 hàng.
--
-- Phần chung của mọi dạng bài -> cột thật (lọc/sắp xếp được).
-- Phần riêng theo dạng bài    -> `config` JSON (không bao giờ dùng trong WHERE).
-- Các lựa chọn/thẻ từ         -> bảng con `exercise_options` (cần thứ tự + đếm).
--
-- BẢN NÀY LÀM 4 DẠNG. Thêm dạng thứ 5 (nghe chép) sau này là một lệnh, KHÔNG
-- khoá bảng, vì giá trị mới nằm ở CUỐI danh sách ENUM:
--   ALTER TABLE exercises MODIFY type ENUM('word_bank','matching_pairs',
--     'picture_selection','fill_blank','audio_dictation') NOT NULL, ALGORITHM=INSTANT;
--   ALTER TABLE exercises ADD COLUMN slow_audio_asset_id BIGINT UNSIGNED NULL;
-- -----------------------------------------------------------------------------
CREATE TABLE exercises (
  id                  BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  course_id           SMALLINT UNSIGNED NOT NULL,
  type                ENUM(
                        'word_bank',         -- Xep tu thanh cau (chips/bubbles)
                        'matching_pairs',    -- Noi cap tu 2 cot
                        'picture_selection', -- Chon anh dung trong 4 anh
                        'fill_blank'         -- Dien tu vao cho trong
                      ) NOT NULL,
  prompt_text         VARCHAR(500) NULL COMMENT 'De bai hoac cau nguon',
  prompt_translation  VARCHAR(500) NULL COMMENT 'Ban dich tham chieu hien khi sai',
  instruction         VARCHAR(150) NULL COMMENT 'Ghi de dong huong dan mac dinh cua dang bai',
  audio_asset_id      BIGINT UNSIGNED NULL COMMENT 'Phat am cau/tu khi bam loa',
  image_asset_id      BIGINT UNSIGNED NULL,
  correct_answer      VARCHAR(500) NULL COMMENT 'Dap an chuan; NULL neu dap an nam o exercise_options',
  answer_alternatives JSON NULL COMMENT 'Mang cac bien the chap nhan duoc',
  grader              ENUM('exact','normalized','token_order','set_match','choice')
                        NOT NULL DEFAULT 'choice'
                        COMMENT 'normalized = bo hoa/thuong + dau cau truoc khi so',
  explanation         VARCHAR(500) NULL COMMENT 'Hien o footer do khi tra loi sai',
  difficulty          TINYINT UNSIGNED NOT NULL DEFAULT 2 COMMENT '1..5, dung chon cau cho bai luyen tap',
  xp_reward           TINYINT UNSIGNED NOT NULL DEFAULT 1,
  config              JSON NULL COMMENT 'Tuy dang bai: blankIndex, pairCount...',
  -- Thống kê tổng hợp, cập nhật bằng job định kỳ (KHÔNG realtime, tránh hotspot
  -- ghi trên hàng nội dung mà nhiều người đang đọc cùng lúc)
  stat_attempts       INT UNSIGNED NOT NULL DEFAULT 0,
  stat_correct        INT UNSIGNED NOT NULL DEFAULT 0,
  is_active           TINYINT(1) NOT NULL DEFAULT 1,
  created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_ex_course_type (course_id, type, is_active),
  KEY idx_ex_course_diff (course_id, difficulty, is_active) COMMENT 'Boc cau cho bai luyen tap',
  CONSTRAINT fk_ex_course FOREIGN KEY (course_id)      REFERENCES courses (id) ON DELETE CASCADE,
  CONSTRAINT fk_ex_audio  FOREIGN KEY (audio_asset_id) REFERENCES media_assets (id) ON DELETE SET NULL,
  CONSTRAINT fk_ex_image  FOREIGN KEY (image_asset_id) REFERENCES media_assets (id) ON DELETE SET NULL,
  CONSTRAINT ck_ex_difficulty CHECK (difficulty BETWEEN 1 AND 5)
) ENGINE=InnoDB;

-- Bảng nối lesson <-> exercise (một câu hỏi có thể thuộc nhiều bài)
CREATE TABLE lesson_exercises (
  lesson_id    INT UNSIGNED NOT NULL,
  position     SMALLINT UNSIGNED NOT NULL COMMENT 'Thu tu xuat hien trong bai',
  exercise_id  BIGINT UNSIGNED NOT NULL,
  is_required  TINYINT(1) NOT NULL DEFAULT 1 COMMENT '0 = cau du bi, boc ngau nhien',
  PRIMARY KEY (lesson_id, position),
  UNIQUE KEY uk_le_lesson_ex (lesson_id, exercise_id),
  KEY idx_le_exercise (exercise_id),
  CONSTRAINT fk_le_lesson   FOREIGN KEY (lesson_id)   REFERENCES lessons (id)   ON DELETE CASCADE,
  CONSTRAINT fk_le_exercise FOREIGN KEY (exercise_id) REFERENCES exercises (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- Lựa chọn / thẻ từ / cặp nối của câu hỏi
-- MỘT bảng phục vụ cả 4 dạng bài, phân biệt bằng cột `role`:
--   choice      : 4 ảnh (picture_selection) hoặc 3 từ gợi ý (fill_blank)
--   token       : thẻ từ ĐÚNG trong word_bank — `position` = thứ tự đúng của câu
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
