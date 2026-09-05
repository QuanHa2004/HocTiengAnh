-- =============================================================================
-- SEED 02 — Khoá học mẫu: minh hoạ CÁCH LƯU từng dạng bài tập
-- Đây là phần đáng đọc nhất nếu bạn muốn hiểu mô hình exercise/exercise_options.
-- =============================================================================
USE `hoctienganh`;

-- --- Media giả lập ----------------------------------------------------------
INSERT INTO media_assets (id, kind, storage_key, mime_type, alt_text) VALUES
  (1, 'audio', 'audio/en/i-am-a-student.mp3',      'audio/mpeg', NULL),
  (2, 'audio', 'audio/en/i-am-a-student-slow.mp3', 'audio/mpeg', NULL),
  (3, 'image', 'img/vocab/apple.webp',  'image/webp', 'Qua tao'),
  (4, 'image', 'img/vocab/banana.webp', 'image/webp', 'Qua chuoi'),
  (5, 'image', 'img/vocab/orange.webp', 'image/webp', 'Qua cam'),
  (6, 'image', 'img/vocab/grape.webp',  'image/webp', 'Chum nho'),
  (7, 'audio', 'audio/en/apple.mp3',    'audio/mpeg', NULL)
ON DUPLICATE KEY UPDATE storage_key = VALUES(storage_key);

-- --- Khoá học / chặng / unit / bài ------------------------------------------
INSERT INTO courses (id, slug, from_language_id, learning_language_id, title, description, status, position)
VALUES (1, 'vi-en-basic', 1, 2, 'Tieng Anh cho nguoi Viet', 'Tu con so 0 den giao tiep co ban', 'published', 1)
ON DUPLICATE KEY UPDATE title = VALUES(title);

INSERT INTO sections (id, course_id, position, title, subtitle, cefr_level, color_hex, is_published)
VALUES (1, 1, 1, 'Chang 1: Nhap mon', 'Chao hoi va gioi thieu ban than', 'A1', '#58CC02', 1)
ON DUPLICATE KEY UPDATE title = VALUES(title);

INSERT INTO units (id, course_id, section_id, position, title, description, color_hex, unit_type, lesson_count, is_published)
VALUES (1, 1, 1, 1, 'Chao hoi', 'Chao hoi va noi ve ban than', '#58CC02', 'normal', 3, 1)
ON DUPLICATE KEY UPDATE title = VALUES(title);

INSERT INTO lessons (id, course_id, unit_id, position, title, lesson_type, exercise_count, xp_reward, is_published) VALUES
  (1, 1, 1, 1, 'Xin chao',       'lesson', 5, 10, 1),
  (2, 1, 1, 2, 'Toi la ai',      'lesson', 5, 10, 1),
  (3, 1, 1, 3, 'Kiem tra unit',  'unit_test', 8, 20, 1)
ON DUPLICATE KEY UPDATE title = VALUES(title);

-- --- Từ vựng ----------------------------------------------------------------
INSERT INTO vocabulary (id, course_id, word, part_of_speech, meaning, ipa, example_source, example_target, audio_asset_id, image_asset_id, cefr_level) VALUES
  (1, 1, 'hello',   'interj', 'xin chao',   '/həˈloʊ/',  'Hello, how are you?', 'Xin chao, ban khoe khong?', NULL, NULL, 'A1'),
  (2, 1, 'student', 'noun',   'hoc sinh',   '/ˈstuːdnt/','I am a student.',     'Toi la hoc sinh.',          NULL, NULL, 'A1'),
  (3, 1, 'apple',   'noun',   'qua tao',    '/ˈæpl/',    'I eat an apple.',     'Toi an mot qua tao.',       7,    3,    'A1'),
  (4, 1, 'banana',  'noun',   'qua chuoi',  '/bəˈnɑːnə/',NULL, NULL, NULL, 4, 'A1'),
  (5, 1, 'orange',  'noun',   'qua cam',    '/ˈɔːrɪndʒ/',NULL, NULL, NULL, 5, 'A1'),
  (6, 1, 'grape',   'noun',   'qua nho',    '/ɡreɪp/',   NULL, NULL, NULL, 6, 'A1')
ON DUPLICATE KEY UPDATE meaning = VALUES(meaning);

-- =============================================================================
-- DẠNG 1 — WORD_BANK (xếp từ thành câu)
-- prompt_text    : câu nguồn hiển thị phía trên
-- correct_answer : câu đúng đầy đủ, dùng để chấm nhanh và hiện khi sai
-- options role=token      : các thẻ THUỘC đáp án, `position` = thứ tự đúng
-- options role=distractor : thẻ nhiễu, không nằm trong đáp án
-- Chấm bài: grader='token_order' — so sánh dãy id thẻ user xếp với dãy token
-- sắp theo position. UI xáo trộn thứ tự hiển thị ở client.
-- =============================================================================
INSERT INTO exercises (id, course_id, type, prompt_text, prompt_translation, correct_answer, grader, explanation, difficulty)
VALUES (1, 1, 'word_bank', 'Toi la hoc sinh', 'I am a student',
        'I am a student', 'token_order',
        'Cau tran thuat: Chu ngu + to be + danh tu.', 2)
ON DUPLICATE KEY UPDATE prompt_text = VALUES(prompt_text);

INSERT INTO exercise_options (exercise_id, position, role, label, is_correct) VALUES
  (1, 1, 'token',      'I',       1),
  (1, 2, 'token',      'am',      1),
  (1, 3, 'token',      'a',       1),
  (1, 4, 'token',      'student', 1),
  (1, 5, 'distractor', 'is',      0),
  (1, 6, 'distractor', 'are',     0),
  (1, 7, 'distractor', 'teacher', 0)
ON DUPLICATE KEY UPDATE label = VALUES(label);

-- =============================================================================
-- DẠNG 2 — MATCHING_PAIRS (nối cặp từ)
-- Mỗi cặp đúng = 2 hàng cùng `pair_key`, một bên pair_left (tiếng Anh),
-- một bên pair_right (nghĩa tiếng Việt). Thêm/bớt cặp chỉ là thêm/bớt hàng.
-- Chấm bài: grader='set_match' — tập cặp user nối phải trùng tập pair_key.
-- =============================================================================
INSERT INTO exercises (id, course_id, type, instruction, grader, difficulty, config)
VALUES (2, 1, 'matching_pairs', 'Chon cap tuong ung', 'set_match', 1,
        JSON_OBJECT('pairCount', 4))
ON DUPLICATE KEY UPDATE instruction = VALUES(instruction);

INSERT INTO exercise_options (exercise_id, position, role, pair_key, label, audio_asset_id, is_correct) VALUES
  (2, 1, 'pair_left',  'p1', 'apple',     7,    1),
  (2, 2, 'pair_left',  'p2', 'banana',    NULL, 1),
  (2, 3, 'pair_left',  'p3', 'orange',    NULL, 1),
  (2, 4, 'pair_left',  'p4', 'grape',     NULL, 1),
  (2, 5, 'pair_right', 'p1', 'qua tao',   NULL, 1),
  (2, 6, 'pair_right', 'p2', 'qua chuoi', NULL, 1),
  (2, 7, 'pair_right', 'p3', 'qua cam',   NULL, 1),
  (2, 8, 'pair_right', 'p4', 'qua nho',   NULL, 1)
ON DUPLICATE KEY UPDATE label = VALUES(label);

-- =============================================================================
-- DẠNG 3 — AUDIO_DICTATION (nghe chép chính tả)
-- audio_asset_id      : bản tốc độ thường
-- slow_audio_asset_id : bản 0.5x cho nút "nghe chậm" (con rùa)
-- answer_alternatives : các biến thể chấp nhận (viết tắt, thiếu dấu câu)
-- grader='normalized' : bỏ hoa/thường, dấu câu, khoảng trắng thừa trước khi so.
-- =============================================================================
INSERT INTO exercises (id, course_id, type, instruction, audio_asset_id, slow_audio_asset_id,
                       correct_answer, answer_alternatives, grader, difficulty, config)
VALUES (3, 1, 'audio_dictation', 'Go lai nhung gi ban nghe duoc', 1, 2,
        'I am a student',
        JSON_ARRAY('I am a student.', 'I''m a student', 'Im a student'),
        'normalized', 3,
        JSON_OBJECT('allowSlowAudio', true, 'autoPlay', true))
ON DUPLICATE KEY UPDATE correct_answer = VALUES(correct_answer);

-- =============================================================================
-- DẠNG 4 — PICTURE_SELECTION (chọn ảnh đúng)
-- 4 lựa chọn role='choice', mỗi lựa chọn có ảnh + nhãn tiếng Anh bên dưới.
-- grader='choice' — chấm bằng exercise_options.is_correct, KHÔNG so chuỗi.
-- =============================================================================
INSERT INTO exercises (id, course_id, type, prompt_text, instruction, grader, difficulty)
VALUES (4, 1, 'picture_selection', 'qua tao', 'Dau la "qua tao"?', 'choice', 1)
ON DUPLICATE KEY UPDATE prompt_text = VALUES(prompt_text);

INSERT INTO exercise_options (exercise_id, position, role, label, image_asset_id, audio_asset_id, is_correct) VALUES
  (4, 1, 'choice', 'apple',  3, 7,    1),
  (4, 2, 'choice', 'banana', 4, NULL, 0),
  (4, 3, 'choice', 'orange', 5, NULL, 0),
  (4, 4, 'choice', 'grape',  6, NULL, 0)
ON DUPLICATE KEY UPDATE label = VALUES(label);

-- =============================================================================
-- DẠNG 5 — FILL_BLANK (điền từ vào chỗ trống)
-- prompt_text dùng ký tự ___ làm chỗ trống; config.blankIndex cho biết chỗ
-- trống thứ mấy nếu câu có nhiều chỗ. 3 lựa chọn dạng radio card.
-- =============================================================================
INSERT INTO exercises (id, course_id, type, prompt_text, prompt_translation, instruction,
                       correct_answer, grader, explanation, difficulty, config)
VALUES (5, 1, 'fill_blank',
        'She ___ my sister.', 'Co ay la chi gai toi.', 'Dien tu con thieu',
        'is', 'choice',
        '"She" la ngoi thu ba so it nen dung "is".', 2,
        JSON_OBJECT('blankIndex', 1))
ON DUPLICATE KEY UPDATE prompt_text = VALUES(prompt_text);

INSERT INTO exercise_options (exercise_id, position, role, label, is_correct) VALUES
  (5, 1, 'choice', 'am',  0),
  (5, 2, 'choice', 'is',  1),
  (5, 3, 'choice', 'are', 0)
ON DUPLICATE KEY UPDATE label = VALUES(label);

-- --- Gắn câu hỏi vào bài học (thứ tự xuất hiện) ------------------------------
INSERT INTO lesson_exercises (lesson_id, position, exercise_id) VALUES
  (1, 1, 4),  -- vào bài bằng câu dễ (chọn ảnh) để tạo đà
  (1, 2, 2),
  (1, 3, 1),
  (1, 4, 5),
  (1, 5, 3)   -- câu khó nhất (nghe chép) đặt cuối
ON DUPLICATE KEY UPDATE exercise_id = VALUES(exercise_id);

-- Câu hỏi tái sử dụng ở bài kiểm tra unit — KHÔNG nhân bản dữ liệu
INSERT INTO lesson_exercises (lesson_id, position, exercise_id) VALUES
  (3, 1, 1), (3, 2, 3), (3, 3, 5)
ON DUPLICATE KEY UPDATE exercise_id = VALUES(exercise_id);

-- --- Câu hỏi kiểm tra từ vựng nào (để cập nhật SRS) --------------------------
INSERT INTO exercise_vocabulary (exercise_id, vocabulary_id, is_primary) VALUES
  (1, 2, 1),
  (2, 3, 1), (2, 4, 1), (2, 5, 1), (2, 6, 1),
  (3, 2, 1),
  (4, 3, 1)
ON DUPLICATE KEY UPDATE is_primary = VALUES(is_primary);

-- --- Ghi chú ngữ pháp của unit ----------------------------------------------
INSERT INTO unit_notes (unit_id, position, title, body_md) VALUES
  (1, 1, 'Dong tu "to be"',
   '**I am** / **You are** / **He, She, It is**\n\nDung "am" voi *I*, "is" voi ngoi thu ba so it, "are" cho con lai.')
ON DUPLICATE KEY UPDATE body_md = VALUES(body_md);
