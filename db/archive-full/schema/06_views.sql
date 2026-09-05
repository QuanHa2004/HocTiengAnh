-- =============================================================================
-- 06_views.sql — VIEW tiện dụng
-- View ở đây chỉ để gom JOIN lặp đi lặp lại; KHÔNG dùng view lồng nhiều tầng
-- (MySQL không materialize view, view lồng nhau dễ sinh derived table tạm).
-- =============================================================================
USE `hoctienganh`;

-- -----------------------------------------------------------------------------
-- Cây bài học đã "làm phẳng", đúng thứ tự hiển thị trên /learn.
-- App LEFT JOIN view này với user_lesson_progress để suy ra trạng thái node.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_learning_path AS
SELECT
  c.id            AS course_id,
  s.id            AS section_id,
  s.position      AS section_pos,
  s.title         AS section_title,
  s.color_hex     AS section_color,
  u.id            AS unit_id,
  u.position      AS unit_pos,
  u.title         AS unit_title,
  u.description   AS unit_description,
  u.color_hex     AS unit_color,
  u.unit_type,
  u.lesson_count,
  l.id            AS lesson_id,
  l.position      AS lesson_pos,
  l.title         AS lesson_title,
  l.lesson_type,
  l.xp_reward,
  l.max_crowns,
  -- Thứ tự tuyệt đối của node trên toàn path: dùng để biết node liền trước là gì
  ROW_NUMBER() OVER (
    PARTITION BY c.id
    ORDER BY s.position, u.position, l.position
  )               AS path_index
FROM courses  c
JOIN sections s ON s.course_id  = c.id  AND s.is_published = 1
JOIN units    u ON u.section_id = s.id  AND u.is_published = 1
JOIN lessons  l ON l.unit_id    = u.id  AND l.is_published = 1
WHERE c.status = 'published';

-- -----------------------------------------------------------------------------
-- Dữ liệu sticky header: cờ, streak, gem, tim, hạng giải đấu
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_user_header AS
SELECT
  u.id               AS user_id,
  u.username,
  u.display_name,
  u.avatar_url,
  u.timezone,
  c.id               AS course_id,
  c.title            AS course_title,
  lang.flag_emoji    AS course_flag,
  st.hearts,
  st.max_hearts,
  st.hearts_updated_at,
  st.unlimited_hearts_until,
  st.gems,
  st.total_xp,
  st.today_xp,
  st.daily_xp_goal,
  st.current_streak,
  st.streak_freezes,
  st.last_activity_date,
  lg.name            AS league_name,
  lg.color_hex       AS league_color,
  uls.current_cohort_id
FROM users u
JOIN user_stats st        ON st.user_id = u.id
LEFT JOIN courses c       ON c.id = u.current_course_id
LEFT JOIN languages lang  ON lang.id = c.learning_language_id
LEFT JOIN user_league_state uls ON uls.user_id = u.id
LEFT JOIN leagues lg      ON lg.id = uls.league_id
WHERE u.status = 'active';

-- -----------------------------------------------------------------------------
-- Bảng xếp hạng đã tính sẵn thứ hạng. Chỉ dùng kèm WHERE cohort_id = ?
-- (window function chạy sau WHERE nên vẫn chỉ xử lý 30 hàng của một phòng).
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_leaderboard AS
SELECT
  m.cohort_id,
  m.user_id,
  u.username,
  u.display_name,
  u.avatar_url,
  m.xp,
  m.joined_at,
  RANK() OVER (PARTITION BY m.cohort_id ORDER BY m.xp DESC, m.joined_at ASC) AS position
FROM league_members m
JOIN users u ON u.id = m.user_id
WHERE u.status = 'active';

-- -----------------------------------------------------------------------------
-- Chất lượng câu hỏi: câu nào tỉ lệ sai bất thường thì biên tập lại
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_exercise_quality AS
SELECT
  e.id            AS exercise_id,
  e.course_id,
  e.type,
  e.difficulty,
  e.prompt_text,
  e.stat_attempts,
  e.stat_correct,
  ROUND(100 * e.stat_correct / NULLIF(e.stat_attempts, 0), 1) AS accuracy_pct
FROM exercises e
WHERE e.is_active = 1 AND e.stat_attempts >= 30;
