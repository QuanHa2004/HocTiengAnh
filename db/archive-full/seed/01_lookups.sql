-- =============================================================================
-- SEED 01 — Dữ liệu tra cứu & cấu hình cân bằng game
-- =============================================================================
USE `hoctienganh`;

-- --- Tham số cân bằng (đổi ở đây, không cần deploy lại) ----------------------
INSERT INTO app_config (config_key, config_value, description) VALUES
  ('hearts',  JSON_OBJECT('max', 5, 'regen_seconds', 1800, 'refill_price_gems', 350),
              'Tim toi da 5, hoi 1 tim moi 30 phut'),
  ('xp',      JSON_OBJECT('per_lesson', 10, 'perfect_bonus', 5, 'level_divisor', 50),
              'level = FLOOR(SQRT(total_xp/50)) + 1'),
  ('streak',  JSON_OBJECT('freeze_price_gems', 200, 'max_freezes', 2, 'repair_price_gems', 450),
              'Bao hiem chuoi ngay hoc'),
  ('league',  JSON_OBJECT('cohort_size', 30, 'promote', 5, 'demote', 5, 'reset_day', 'sunday'),
              'Giai dau tuan'),
  ('quests',  JSON_OBJECT('daily_count', 3, 'chest_gems', 15),
              'So nhiem vu giao moi ngay')
ON DUPLICATE KEY UPDATE config_value = VALUES(config_value);

-- --- Ngôn ngữ ---------------------------------------------------------------
INSERT INTO languages (id, code, name, native_name, flag_emoji) VALUES
  (1, 'vi', 'Vietnamese', 'Tieng Viet', '🇻🇳'),
  (2, 'en', 'English',    'Tieng Anh',  '🇬🇧')
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- --- Hạng giải đấu ----------------------------------------------------------
INSERT INTO leagues (id, tier, code, name, color_hex, reward_gems_1st, reward_gems_2nd, reward_gems_3rd) VALUES
  (1,  1, 'bronze',   'Dong',        '#CD7F32', 20,  15,  10),
  (2,  2, 'silver',   'Bac',         '#C0C0C0', 30,  20,  15),
  (3,  3, 'gold',     'Vang',        '#FFD700', 40,  30,  20),
  (4,  4, 'sapphire', 'Lam Ngoc',    '#0F52BA', 50,  35,  25),
  (5,  5, 'ruby',     'Hong Ngoc',   '#E0115F', 60,  40,  30),
  (6,  6, 'emerald',  'Luc Bao',     '#50C878', 70,  50,  35),
  (7,  7, 'amethyst', 'Thach Anh',   '#9966CC', 80,  60,  40),
  (8,  8, 'pearl',    'Ngoc Trai',   '#EAE0C8', 90,  70,  50),
  (9,  9, 'obsidian', 'Hac Diem',    '#3B3C36', 100, 80,  60),
  (10,10, 'diamond',  'Kim Cuong',   '#B9F2FF', 150, 100, 75)
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- --- Cửa hàng ---------------------------------------------------------------
INSERT INTO shop_items (code, name, description, category, effect, price_gems, effect_value, duration_seconds, max_owned, position) VALUES
  ('refill_hearts',   'Hoi day tim',      'Nap day 5 tim ngay lap tuc',            'hearts', 'refill_hearts',       350, 5,   NULL,  1, 1),
  ('unlimited_1d',    'Tim vo han 1 ngay','Hoc thoai mai 24 gio khong lo het tim', 'hearts', 'unlimited_hearts_1d', 500, 1,   86400, 1, 2),
  ('streak_freeze',   'Bao hiem streak',  'Giu chuoi ngay hoc khi ban nghi 1 ngay','streak', 'streak_freeze',       200, 1,   NULL,  2, 3),
  ('streak_repair',   'Vá streak',        'Khoi phuc chuoi vua bi dut',            'streak', 'streak_repair',       450, 1,   NULL,  1, 4),
  ('xp_boost_15m',    'Tang toc XP',      'Nhan doi XP trong 15 phut',             'boost',  'xp_boost_15m',        250, 2,   900,   1, 5)
ON DUPLICATE KEY UPDATE name = VALUES(name), price_gems = VALUES(price_gems);

-- --- Mẫu nhiệm vụ hằng ngày -------------------------------------------------
INSERT INTO quest_templates (code, scope, title, metric, target_value, reward_type, reward_amount, weight, min_level) VALUES
  ('xp_10',        'daily', 'Dat 10 XP hom nay',            'xp_earned',          10, 'gems', 10, 20, 1),
  ('xp_30',        'daily', 'Dat 30 XP hom nay',            'xp_earned',          30, 'gems', 15, 20, 2),
  ('xp_50',        'daily', 'Dat 50 XP hom nay',            'xp_earned',          50, 'gems', 20, 10, 5),
  ('lesson_3',     'daily', 'Hoan thanh 3 bai hoc',         'lessons_completed',   3, 'gems', 15, 15, 1),
  ('perfect_1',    'daily', 'Hoan thanh 1 bai khong sai',   'perfect_lessons',     1, 'gems', 20, 15, 3),
  ('combo_5',      'daily', 'Tra loi dung 5 cau lien tiep', 'correct_streak',      5, 'gems', 10, 15, 1),
  ('time_10',      'daily', 'Hoc 10 phut',                  'time_spent_minutes', 10, 'gems', 10, 10, 1),
  ('listen_10',    'daily', 'Lam dung 10 cau nghe',         'listening_correct',  10, 'gems', 15,  8, 4),
  ('review_1',     'daily', 'Hoan thanh 1 bai on tap',      'review_completed',    1, 'gems', 10, 10, 2),
  ('fix_3',        'daily', 'Sua 3 loi sai cu',             'mistakes_fixed',      3, 'gems', 15,  8, 3),
  ('weekly_xp_200','weekly','Dat 200 XP trong tuan',        'xp_earned',         200, 'gems', 60, 10, 1)
ON DUPLICATE KEY UPDATE title = VALUES(title);

-- --- Thành tựu --------------------------------------------------------------
INSERT INTO achievements (id, code, name, description, metric, position) VALUES
  (1, 'wildfire',   'Lua chay',    'Duy tri chuoi ngay hoc',            'current_streak',    1),
  (2, 'scholar',    'Hoc gia',     'Hoc duoc bao nhieu tu vung',        'words_learned',     2),
  (3, 'sharpshooter','Thien xa',   'Hoan thanh bai hoc khong sai cau nao','perfect_lessons', 3),
  (4, 'champion',   'Nha vo dich', 'Vao top 3 giai dau',                'league_top3',       4),
  (5, 'sage',       'Hien triet',  'Tong XP kiem duoc',                 'total_xp',          5)
ON DUPLICATE KEY UPDATE name = VALUES(name);

INSERT INTO achievement_tiers (achievement_id, tier, threshold, reward_gems) VALUES
  (1,1,3,10),(1,2,7,20),(1,3,14,30),(1,4,30,50),(1,5,100,100),(1,6,365,365),
  (2,1,10,10),(2,2,50,20),(2,3,100,30),(2,4,250,50),(2,5,500,100),
  (3,1,1,10),(3,2,10,20),(3,3,25,30),(3,4,50,50),(3,5,100,100),
  (4,1,1,20),(4,2,5,40),(4,3,10,60),(4,4,25,100),
  (5,1,100,10),(5,2,500,20),(5,3,1000,30),(5,4,5000,60),(5,5,10000,120)
ON DUPLICATE KEY UPDATE reward_gems = VALUES(reward_gems);
