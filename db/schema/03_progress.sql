-- =============================================================================
-- 03_progress.sql — TIẾN ĐỘ HỌC & PHIÊN LÀM BÀI (5 bảng)
--
-- Nguyên tắc "hàng thưa" (sparse rows):
--   KHÔNG sinh sẵn hàng "locked" cho mọi (user, lesson). Với 500 bài học và
--   100k user, cách đó tạo 50 TRIỆU hàng vô nghĩa. Chỉ ghi hàng khi user thực
--   sự chạm vào bài. Trạng thái `locked` được SUY RA ở tầng app:
--     có hàng completed                          -> đã xong (crown)
--     không có hàng, node liền trước đã completed -> active (bounce)
--     còn lại                                     -> locked (ổ khoá xám)
--
-- Nguyên tắc PK tổ hợp (user_id, x_id):
--   InnoDB lưu dữ liệu theo clustered index = PK. Đặt user_id đứng đầu khiến
--   toàn bộ tiến độ của một người nằm liền kề trên đĩa -> dựng learning path là
--   một range scan duy nhất, không random I/O.
-- =============================================================================
USE `hoctienganh`;
-- Mỗi file tự khai báo bảng mã: client `mysql` không phải lúc nào cũng mặc định utf8mb4
-- (trong Docker là latin1), và mỗi file chạy trên một kết nối riêng.
SET NAMES utf8mb4;

-- -----------------------------------------------------------------------------
-- Ghi danh khoá học
-- -----------------------------------------------------------------------------
CREATE TABLE user_courses (
  user_id           BIGINT UNSIGNED NOT NULL,
  course_id         SMALLINT UNSIGNED NOT NULL,
  xp_in_course      INT UNSIGNED NOT NULL DEFAULT 0,
  lessons_completed INT UNSIGNED NOT NULL DEFAULT 0,
  current_lesson_id INT UNSIGNED NULL COMMENT 'Node dang mo, de nut "TIEP TUC" nhay thang toi',
  is_active         TINYINT(1) NOT NULL DEFAULT 1,
  enrolled_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_studied_at   TIMESTAMP NULL,
  PRIMARY KEY (user_id, course_id),
  KEY idx_uc_course (course_id, xp_in_course DESC),
  CONSTRAINT fk_uc_user   FOREIGN KEY (user_id)   REFERENCES users (id)   ON DELETE CASCADE,
  CONSTRAINT fk_uc_course FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- Tiến độ theo node bài học — bảng được đọc nhiều nhất ở màn /learn
-- -----------------------------------------------------------------------------
CREATE TABLE user_lesson_progress (
  user_id            BIGINT UNSIGNED NOT NULL,
  lesson_id          INT UNSIGNED NOT NULL,
  status             ENUM('in_progress','completed') NOT NULL DEFAULT 'in_progress',
  best_accuracy      TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '0..100 (%)',
  times_completed    SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  perfect_count      SMALLINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'So lan hoan thanh khong mat tim',
  first_completed_at TIMESTAMP NULL,
  last_completed_at  TIMESTAMP NULL,
  updated_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, lesson_id),
  KEY idx_ulp_lesson (lesson_id, status) COMMENT 'Thong ke ti le hoan thanh tung bai',
  CONSTRAINT fk_ulp_user   FOREIGN KEY (user_id)   REFERENCES users (id)   ON DELETE CASCADE,
  CONSTRAINT fk_ulp_lesson FOREIGN KEY (lesson_id) REFERENCES lessons (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- Tiến độ theo unit — PHI CHUẨN HOÁ có chủ đích.
-- Hoàn toàn suy được từ user_lesson_progress, nhưng header unit trên path cần
-- "3/5 bài" ngay khi cuộn tới. Tính lại bằng COUNT mỗi lần cuộn là lãng phí,
-- nên duy trì bộ đếm ở đây, cập nhật trong cùng transaction hoàn thành bài.
-- -----------------------------------------------------------------------------
CREATE TABLE user_unit_progress (
  user_id           BIGINT UNSIGNED NOT NULL,
  unit_id           SMALLINT UNSIGNED NOT NULL,
  lessons_completed SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  is_completed      TINYINT(1) NOT NULL DEFAULT 0,
  completed_at      TIMESTAMP NULL,
  PRIMARY KEY (user_id, unit_id),
  CONSTRAINT fk_uup_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_uup_unit FOREIGN KEY (unit_id) REFERENCES units (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- PHIÊN LÀM BÀI — một lần bấm vào node và làm tới khi xong/bỏ dở
--
-- `idempotency_key` là chi tiết chống lỗi mạng/gian lận quan trọng: client sinh
-- một UUID khi bắt đầu phiên; API "hoàn thành bài" dùng chính key đó. Người
-- dùng bấm hai lần hoặc mạng retry cũng chỉ cộng XP đúng một lần.
--
-- mode = 'practice' là BÀI LUYỆN TẬP HỒI TIM: bốc lại câu từ các bài đã học,
-- không trừ tim khi sai, hoàn thành thì được +1 tim.
-- -----------------------------------------------------------------------------
CREATE TABLE lesson_sessions (
  id               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id          BIGINT UNSIGNED NOT NULL,
  course_id        SMALLINT UNSIGNED NOT NULL,
  lesson_id        INT UNSIGNED NULL COMMENT 'NULL voi bai luyen tap (khong thuoc node nao)',
  mode             ENUM('lesson','practice','unit_test') NOT NULL DEFAULT 'lesson',
  state            ENUM('active','completed','abandoned','failed') NOT NULL DEFAULT 'active'
                     COMMENT 'failed = het tim giua chung',
  total_exercises  TINYINT UNSIGNED NOT NULL DEFAULT 0,
  correct_count    TINYINT UNSIGNED NOT NULL DEFAULT 0,
  wrong_count      TINYINT UNSIGNED NOT NULL DEFAULT 0,
  max_combo        TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Chuoi dung lien tiep dai nhat',
  hearts_before    TINYINT UNSIGNED NOT NULL DEFAULT 5,
  hearts_lost      TINYINT UNSIGNED NOT NULL DEFAULT 0,
  hearts_restored  TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Voi mode practice',
  xp_earned        SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  duration_ms      INT UNSIGNED NOT NULL DEFAULT 0,
  idempotency_key  CHAR(36) NOT NULL COMMENT 'UUID do client sinh khi bat dau phien',
  started_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at     TIMESTAMP NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uk_session_idem (idempotency_key),
  KEY idx_sess_user_time (user_id, started_at DESC) COMMENT 'Lich su hoc gan day',
  KEY idx_sess_user_active (user_id, state) COMMENT 'Tim phien dang do de khoi phuc',
  KEY idx_sess_lesson (lesson_id, state),
  CONSTRAINT fk_sess_user   FOREIGN KEY (user_id)   REFERENCES users (id)   ON DELETE CASCADE,
  CONSTRAINT fk_sess_course FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE CASCADE,
  CONSTRAINT fk_sess_lesson FOREIGN KEY (lesson_id) REFERENCES lessons (id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- Từng lượt trả lời — BẢNG LỚN NHẤT hệ thống (10 hàng/bài học)
-- Giữ hàng thật hẹp. Không FK sang exercises để tránh chi phí kiểm tra ràng
-- buộc trên đường ghi nóng, và để sau này phân mảnh theo tháng không vướng
-- (MySQL cấm FK trên bảng đã phân mảnh) — xem 06_ops.sql.
-- -----------------------------------------------------------------------------
CREATE TABLE session_answers (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  session_id    BIGINT UNSIGNED NOT NULL,
  exercise_id   BIGINT UNSIGNED NOT NULL COMMENT 'Khong dat FK: xem ghi chu tren',
  position      TINYINT UNSIGNED NOT NULL COMMENT 'Cau thu may trong phien',
  is_correct    TINYINT(1) NOT NULL,
  is_retry      TINYINT(1) NOT NULL DEFAULT 0 COMMENT '1 = cau sai duoc day lai cuoi phien',
  user_answer   VARCHAR(500) NULL COMMENT 'Dap an tho, phuc vu phan tich loi sai',
  time_taken_ms INT UNSIGNED NOT NULL DEFAULT 0,
  answered_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_sa_session (session_id, position),
  KEY idx_sa_exercise (exercise_id, is_correct) COMMENT 'Cau nao ti le sai cao -> bien tap lai',
  CONSTRAINT fk_sa_session FOREIGN KEY (session_id) REFERENCES lesson_sessions (id) ON DELETE CASCADE
) ENGINE=InnoDB;
