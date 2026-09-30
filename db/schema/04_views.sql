-- =============================================================================
-- 04_views.sql — VIEW tiện dụng
-- View ở đây chỉ để gom JOIN lặp đi lặp lại; KHÔNG lồng view nhiều tầng
-- (MySQL không materialize view, view lồng nhau dễ sinh derived table tạm).
-- =============================================================================
USE `hoctienganh`;
-- Mỗi file tự khai báo bảng mã: client `mysql` không phải lúc nào cũng mặc định utf8mb4
-- (trong Docker là latin1), và mỗi file chạy trên một kết nối riêng.
SET NAMES utf8mb4;

-- -----------------------------------------------------------------------------
-- Cây bài học đã "làm phẳng", đúng thứ tự hiển thị trên /learn.
-- App LEFT JOIN view này với user_lesson_progress để suy ra trạng thái node.
-- `path_index` là thứ tự tuyệt đối của node trên toàn path -> "node liền trước"
-- chỉ là path_index - 1, không cần truy ngược section/unit.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_learning_path AS
SELECT
  c.id          AS course_id,
  s.id          AS section_id,
  s.position    AS section_pos,
  s.title       AS section_title,
  s.color_hex   AS section_color,
  u.id          AS unit_id,
  u.position    AS unit_pos,
  u.title       AS unit_title,
  u.description AS unit_description,
  u.color_hex   AS unit_color,
  u.lesson_count,
  l.id          AS lesson_id,
  l.position    AS lesson_pos,
  l.title       AS lesson_title,
  l.lesson_type,
  l.xp_reward,
  ROW_NUMBER() OVER (
    PARTITION BY c.id
    ORDER BY s.position, u.position, l.position
  )             AS path_index
FROM courses  c
JOIN sections s ON s.course_id  = c.id AND s.is_published = 1
JOIN units    u ON u.section_id = s.id AND u.is_published = 1
JOIN lessons  l ON l.unit_id    = u.id AND l.is_published = 1
WHERE c.status = 'published';

-- -----------------------------------------------------------------------------
-- Dữ liệu sticky header: cờ ngôn ngữ, streak, tim, vòng tròn mục tiêu ngày
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_user_header AS
SELECT
  u.id            AS user_id,
  u.username,
  u.display_name,
  u.avatar_url,
  u.timezone,
  c.id            AS course_id,
  c.title         AS course_title,
  lang.flag_emoji AS course_flag,
  st.hearts,
  st.max_hearts,
  st.hearts_updated_at,
  st.total_xp,
  st.level,
  st.today_xp,
  st.daily_xp_goal,
  st.current_streak,
  st.longest_streak,
  st.last_activity_date
FROM users u
JOIN user_stats st       ON st.user_id = u.id
LEFT JOIN courses c      ON c.id = u.current_course_id
LEFT JOIN languages lang ON lang.id = c.learning_language_id
WHERE u.status = 'active';

-- -----------------------------------------------------------------------------
-- Chất lượng câu hỏi: câu nào tỉ lệ sai bất thường thì biên tập lại
-- (cột stat_* được job chạy đêm cập nhật — xem 06_ops.sql)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_exercise_quality AS
SELECT
  e.id AS exercise_id,
  e.course_id,
  e.type,
  e.difficulty,
  e.prompt_text,
  e.stat_attempts,
  e.stat_correct,
  ROUND(100 * e.stat_correct / NULLIF(e.stat_attempts, 0), 1) AS accuracy_pct
FROM exercises e
WHERE e.is_active = 1 AND e.stat_attempts >= 30;
