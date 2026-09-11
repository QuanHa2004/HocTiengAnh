/**
 * Kiem tra tinh toan ven cua noi dung hoc: npm run check:content
 *
 * Moi truy van duoi day PHAI tra ve rong. Chung bat nhung loi ma rang buoc cua
 * MySQL KHONG bat duoc — cau hoi khong co dap an dung, cap noi thieu ve phai,
 * anh khai trong database nhung khong co file. Nhung loi nay chi lo ra khi co
 * nguoi hoc ket giua bai, nen phai kiem bang may.
 *
 * Khong can server chay, chi can database.
 */
import { createConnection } from "mysql2/promise";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

for (const l of readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n")) {
  const m = l.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
  if (m) process.env[m[1]] ??= m[2].trim();
}
const db = await createConnection({
  host: process.env.DB_HOST, port: +process.env.DB_PORT, user: process.env.DB_USER,
  password: process.env.DB_PASSWORD, database: process.env.DB_NAME, charset: "utf8mb4",
});

const CHECKS = [
  ["Câu chọn hình / điền từ không có đúng 1 đáp án đúng", `
    SELECT e.id, e.type, SUM(o.is_correct) n FROM exercises e
      JOIN exercise_options o ON o.exercise_id=e.id
     WHERE e.type IN ('picture_selection','fill_blank')
     GROUP BY e.id HAVING n <> 1`],

  ["Câu chọn hình thiếu ảnh", `
    SELECT e.id FROM exercises e JOIN exercise_options o ON o.exercise_id=e.id
     WHERE e.type='picture_selection' AND o.role='choice' AND o.image_asset_id IS NULL`],

  ["Câu xếp câu không có thẻ token", `
    SELECT e.id FROM exercises e
     WHERE e.type='word_bank'
       AND NOT EXISTS (SELECT 1 FROM exercise_options o WHERE o.exercise_id=e.id AND o.role='token')`],

  // Chỉ trùng Y HỆT mới là lỗi. Chấm bài so theo id của thẻ, nên hai thẻ đọc
  // giống hệt nhau khiến người học bấm đúng vẫn có thể bị chấm sai.
  // "The" và "the" thì khác: người học nhìn thấy chữ hoa và phân biệt được,
  // và đặt sai chỗ thì câu ghép ra cũng sai chính tả thật.
  // Phải dùng BINARY: collation của database là utf8mb4_0900_ai_ci, vốn KHÔNG
  // phân biệt hoa/thường, nên GROUP BY label thường sẽ gộp "The" với "the".
  ["Câu xếp câu có thẻ trùng Y HỆT", `
    SELECT o.exercise_id, BINARY o.label lbl, COUNT(*) n FROM exercise_options o
      JOIN exercises e ON e.id=o.exercise_id
     WHERE e.type='word_bank' AND o.role IN ('token','distractor')
     GROUP BY o.exercise_id, BINARY o.label HAVING n > 1`],

  ["correct_answer không khớp thứ tự thẻ token", `
    SELECT e.id, e.correct_answer, GROUP_CONCAT(o.label ORDER BY o.position SEPARATOR ' ') built
      FROM exercises e JOIN exercise_options o ON o.exercise_id=e.id AND o.role='token'
     WHERE e.type='word_bank'
     GROUP BY e.id HAVING built <> e.correct_answer`],

  ["Cặp nối lệch (thiếu vế trái hoặc vế phải)", `
    SELECT o.exercise_id, o.pair_key, COUNT(*) n FROM exercise_options o
     WHERE o.role IN ('pair_left','pair_right')
     GROUP BY o.exercise_id, o.pair_key HAVING n <> 2`],

  ["Câu điền từ thiếu dấu ___", `
    SELECT id, prompt_text FROM exercises
     WHERE type='fill_blank' AND prompt_text NOT LIKE '%\\_\\_\\_%'`],

  ["Lựa chọn trùng nhau trong cùng một câu", `
    SELECT o.exercise_id, LOWER(o.label) lbl, COUNT(*) n FROM exercise_options o
     WHERE o.role='choice' GROUP BY o.exercise_id, LOWER(o.label) HAVING n > 1`],

  ["grader không khớp dạng bài", `
    SELECT id, type, grader FROM exercises
     WHERE (type='word_bank' AND grader<>'token_order')
        OR (type='matching_pairs' AND grader<>'set_match')
        OR (type IN ('picture_selection','fill_blank') AND grader<>'choice')`],

  ["Bài học không có câu hỏi nào", `
    SELECT l.id, l.title FROM lessons l
     WHERE NOT EXISTS (SELECT 1 FROM lesson_exercises le WHERE le.lesson_id=l.id)`],

  ["exercise_count khác số câu thực gắn", `
    SELECT l.id, l.exercise_count, COUNT(le.exercise_id) n FROM lessons l
      LEFT JOIN lesson_exercises le ON le.lesson_id=l.id
     GROUP BY l.id HAVING n <> l.exercise_count`],

  ["units.lesson_count sai", `
    SELECT u.id, u.lesson_count, COUNT(l.id) n FROM units u
      LEFT JOIN lessons l ON l.unit_id=u.id AND l.is_published=1
     GROUP BY u.id HAVING n <> u.lesson_count`],

  ["Câu hỏi chưa gắn vào bài nào", `
    SELECT e.id, e.type FROM exercises e
     WHERE NOT EXISTS (SELECT 1 FROM lesson_exercises le WHERE le.exercise_id=e.id)`],

  ["units.course_id lệch với chặng cha", `
    SELECT u.id FROM units u JOIN sections s ON s.id=u.section_id WHERE u.course_id<>s.course_id`],

  ["lessons.course_id lệch với phần cha", `
    SELECT l.id FROM lessons l JOIN units u ON u.id=l.unit_id WHERE l.course_id<>u.course_id`],

  ["Câu hỏi thuộc khoá khác với bài chứa nó", `
    SELECT le.lesson_id, le.exercise_id FROM lesson_exercises le
      JOIN lessons l ON l.id=le.lesson_id JOIN exercises e ON e.id=le.exercise_id
     WHERE l.course_id <> e.course_id`],
];

let bad = 0;
for (const [name, sql] of CHECKS) {
  const [rows] = await db.query(sql);
  if (rows.length === 0) console.log(`  ok   ${name}`);
  else {
    bad++;
    console.log(`  FAIL ${name} — ${rows.length} hàng`);
    console.table(rows.slice(0, 5));
  }
}

// File anh phai ton tai that. Anh co san (img/...) nam trong frontend/public/media,
// anh tai len (upload/...) do backend ghi vao backend/storage/media.
const repoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const mediaFile = (key) =>
  key.startsWith("upload/")
    ? path.join(process.env.MEDIA_STORAGE_DIR ?? path.join(repoRoot, "backend", "storage", "media"), key)
    : path.join(repoRoot, "frontend", "public", "media", key);
const [media] = await db.query(`SELECT id, storage_key FROM media_assets`);
const missing = media.filter((m) => !existsSync(mediaFile(m.storage_key)));
if (missing.length === 0) console.log(`  ok   ${media.length} ảnh đều có file trên đĩa`);
else { bad++; console.log(`  FAIL thiếu file ảnh:`, missing.map((m) => m.storage_key)); }

const [[sum]] = await db.query(`
  SELECT (SELECT COUNT(*) FROM courses) c, (SELECT COUNT(*) FROM sections) s,
         (SELECT COUNT(*) FROM units) u, (SELECT COUNT(*) FROM lessons) l,
         (SELECT COUNT(*) FROM exercises) e, (SELECT COUNT(*) FROM media_assets) m`);
console.log(`\n${sum.c} khoá · ${sum.s} chặng · ${sum.u} phần · ${sum.l} bài · ${sum.e} câu hỏi · ${sum.m} ảnh`);
console.log(bad === 0 ? "\nTOAN VEN" : `\n${bad} nhom loi`);

await db.end();
process.exit(bad === 0 ? 0 : 1);
