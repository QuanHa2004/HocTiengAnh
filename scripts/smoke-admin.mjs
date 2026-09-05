/**
 * Kiem thu toan bo luong quan tri, tu tao khoa hoc den khi hoc vien lam duoc bai.
 *
 * Diem mau chot o cuoi: nhung cau hoi soan qua API quan tri phai CHAM DUOC bang
 * dung bo cham diem ma hoc vien dung. Neu adminContent.ts sinh sai role hay
 * pair_key thi buoc do se bao SAI.
 */
import { createConnection } from "mysql2/promise";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

const BASE = "http://localhost:3000";

for (const line of readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n")) {
  const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
  if (m) process.env[m[1]] ??= m[2].trim();
}

let pass = 0, fail = 0;
function check(name, cond, extra = "") {
  if (cond) { pass++; console.log(`  ok   ${name}`); }
  else { fail++; console.log(`  FAIL ${name} ${extra}`); }
}

// --- phien lam viec rieng cho tung vai tro -----------------------------------
function makeClient() {
  let cookie = "";
  return async function call(method, path, body) {
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const sc = res.headers.get("set-cookie");
    if (sc) cookie = sc.split(";")[0];
    const text = await res.text();
    let parsed = {};
    try { parsed = text ? JSON.parse(text) : {}; } catch { parsed = { raw: text.slice(0, 200) }; }
    return { status: res.status, body: parsed };
  };
}

const db = await createConnection({
  host: process.env.DB_HOST, port: Number(process.env.DB_PORT),
  user: process.env.DB_USER, password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME, charset: "utf8mb4",
});

const tag = Date.now().toString(36);
const admin = makeClient();
const student = makeClient();

console.log("\n=== 1. Tao hai tai khoan ===");
const adminAcc = { email: `ad_${tag}@x.vn`, username: `ad_${tag}`, password: "matkhau12345", timezone: "Asia/Ho_Chi_Minh" };
const stuAcc = { email: `st_${tag}@x.vn`, username: `st_${tag}`, password: "matkhau12345", timezone: "Asia/Ho_Chi_Minh" };
check("dang ky admin", (await admin("POST", "/api/auth/register", adminAcc)).status === 201);
check("dang ky hoc vien", (await student("POST", "/api/auth/register", stuAcc)).status === 201);

console.log("\n=== 2. Hoc vien KHONG duoc dung API quan tri ===");
const denied = await student("GET", "/api/admin/courses");
check("GET /api/admin/courses -> 403", denied.status === 403, `(nhan ${denied.status})`);
check("ma loi la FORBIDDEN", denied.body.error?.code === "FORBIDDEN", JSON.stringify(denied.body));

const deniedPost = await student("POST", "/api/admin/exercises", { courseId: 1, type: "fill_blank", promptText: "x ___ y", choices: [{ label: "a", isCorrect: true }, { label: "b", isCorrect: false }] });
check("POST /api/admin/exercises -> 403", deniedPost.status === 403, `(nhan ${deniedPost.status})`);

const anon = makeClient();
const anonRes = await anon("GET", "/api/admin/courses");
check("chua dang nhap -> 401", anonRes.status === 401, `(nhan ${anonRes.status})`);

console.log("\n=== 3. Cap quyen admin roi dang nhap lai ===");
await db.query(`UPDATE users SET role='admin' WHERE username=?`, [adminAcc.username]);
check("dang nhap lai", (await admin("POST", "/api/auth/login", { identifier: adminAcc.username, password: adminAcc.password })).status === 200);
const me = await admin("GET", "/api/auth/me");
check("/api/auth/me tra role=admin", me.body.user?.role === "admin", JSON.stringify(me.body.user?.role));
check("GET /api/admin/courses -> 200", (await admin("GET", "/api/admin/courses")).status === 200);

console.log("\n=== 4. Tao khoa hoc moi ===");
const created = await admin("POST", "/api/admin/courses", {
  slug: `thu-nghiem-${tag}`, title: `Khoá thử nghiệm ${tag}`,
  description: "Tạo bằng API quản trị", fromLanguageId: 1, learningLanguageId: 2,
});
check("tao khoa hoc -> 201", created.status === 201, JSON.stringify(created.body));
const courseId = created.body.id;

const dupe = await admin("POST", "/api/admin/courses", {
  slug: `thu-nghiem-${tag}`, title: "Trùng slug", fromLanguageId: 1, learningLanguageId: 2,
});
check("slug trung -> 409", dupe.status === 409, `(nhan ${dupe.status})`);

console.log("\n=== 5. Chang / phan / bai ===");
const sec = await admin("POST", "/api/admin/sections", { courseId, title: "Chặng 1 — Thử", isPublished: true });
check("tao chang -> 201", sec.status === 201);
const unit = await admin("POST", "/api/admin/units", { sectionId: sec.body.id, title: "Đồ ăn", isPublished: true });
check("tao phan -> 201", unit.status === 201);
const lesson = await admin("POST", "/api/admin/lessons", { unitId: unit.body.id, title: "Bài thử" });
check("tao bai -> 201", lesson.status === 201);
const lessonId = lesson.body.id;

const [[unitRow]] = await db.query(`SELECT course_id FROM units WHERE id=?`, [unit.body.id]);
check("units.course_id suy tu chang", unitRow.course_id === courseId, `(${unitRow.course_id})`);

console.log("\n=== 6. Soan cau hoi ca 4 dang ===");
const [[img]] = await db.query(`SELECT id FROM media_assets WHERE kind IN ('image','svg') LIMIT 1`);
const [imgs] = await db.query(`SELECT id FROM media_assets WHERE kind IN ('image','svg') ORDER BY id LIMIT 4`);

const drafts = [
  { type: "word_bank", courseId, promptText: "Tôi thích táo",
    tokens: ["I", "like", "apples"], distractors: ["banana", "eat"],
    explanation: "Thì hiện tại đơn với chủ ngữ I." },
  { type: "matching_pairs", courseId,
    pairs: [{ left: "rice", right: "cơm" }, { left: "fish", right: "cá" }, { left: "soup", right: "canh" }] },
  { type: "picture_selection", courseId, promptText: "quả táo",
    choices: imgs.map((m, i) => ({ label: `img${i}`, imageAssetId: m.id, isCorrect: i === 0 })) },
  { type: "fill_blank", courseId, promptText: "I ___ hungry.", promptTranslation: "Tôi đói.",
    choices: [{ label: "am", isCorrect: true }, { label: "is", isCorrect: false }, { label: "are", isCorrect: false }] },
];

const exerciseIds = [];
for (const draft of drafts) {
  const res = await admin("POST", "/api/admin/exercises", draft);
  check(`tao ${draft.type} -> 201`, res.status === 201, JSON.stringify(res.body).slice(0, 200));
  if (res.status === 201) exerciseIds.push(res.body.id);
}

console.log("\n=== 7. Chan du lieu hong ===");
const bad = [
  ["hai dap an dung", { type: "fill_blank", courseId, promptText: "a ___ b", choices: [{ label: "x", isCorrect: true }, { label: "y", isCorrect: true }] }],
  ["khong co dap an dung", { type: "fill_blank", courseId, promptText: "a ___ b", choices: [{ label: "x", isCorrect: false }, { label: "y", isCorrect: false }] }],
  ["thieu dau ___", { type: "fill_blank", courseId, promptText: "khong co cho trong", choices: [{ label: "x", isCorrect: true }, { label: "y", isCorrect: false }] }],
  ["the tu trung nhau", { type: "word_bank", courseId, promptText: "x", tokens: ["I", "am"], distractors: ["am"] }],
  ["chi co 2 cap", { type: "matching_pairs", courseId, pairs: [{ left: "a", right: "b" }, { left: "c", right: "d" }] }],
  ["anh khong hop le", { type: "picture_selection", courseId, promptText: "x", choices: [{ label: "a", imageAssetId: 0, isCorrect: true }, { label: "b", imageAssetId: img.id, isCorrect: false }] }],
];
for (const [name, payload] of bad) {
  const res = await admin("POST", "/api/admin/exercises", payload);
  check(`tu choi: ${name}`, res.status === 422 || res.status === 400, `(nhan ${res.status})`);
}

console.log("\n=== 8. Gan cau hoi vao bai ===");
const attach = await admin("PUT", `/api/admin/lessons/${lessonId}/exercises`, { exerciseIds });
check("gan 4 cau -> 200", attach.status === 200, JSON.stringify(attach.body));
const [[lrow]] = await db.query(`SELECT exercise_count FROM lessons WHERE id=?`, [lessonId]);
check("lessons.exercise_count = 4", lrow.exercise_count === 4, `(${lrow.exercise_count})`);

const dup = await admin("PUT", `/api/admin/lessons/${lessonId}/exercises`, { exerciseIds: [exerciseIds[0], exerciseIds[0]] });
check("cau trung trong cung bai -> 400", dup.status === 400, `(nhan ${dup.status})`);

const foreign = await admin("PUT", `/api/admin/lessons/${lessonId}/exercises`, { exerciseIds: [1] });
check("cau cua khoa khac -> 400", foreign.status === 400, `(nhan ${foreign.status})`);

await admin("PUT", `/api/admin/lessons/${lessonId}/exercises`, { exerciseIds });

console.log("\n=== 9. Xuat ban ===");
check("xuat ban bai", (await admin("PATCH", `/api/admin/lessons/${lessonId}`, { isPublished: true })).status === 200);
const [[urow]] = await db.query(`SELECT lesson_count FROM units WHERE id=?`, [unit.body.id]);
check("units.lesson_count = 1", urow.lesson_count === 1, `(${urow.lesson_count})`);
check("xuat ban khoa hoc", (await admin("PATCH", `/api/admin/courses/${courseId}`, { status: "published" })).status === 200);

console.log("\n=== 10. Hoc vien hoc thu khoa moi ===");
check("ghi danh", (await student("POST", `/api/courses/${courseId}/enroll`, { setAsCurrent: true })).status === 200);
const path = await student("GET", `/api/courses/${courseId}/path`);
check("path co 1 bai", path.body.sections?.[0]?.units?.[0]?.lessons?.length === 1, JSON.stringify(path.body).slice(0, 200));

const start = await student("POST", `/api/lessons/${lessonId}/start`, { idempotencyKey: randomUUID() });
check("bat dau bai -> 201", start.status === 201, JSON.stringify(start.body).slice(0, 200));
check("nhan du 4 cau", start.body.exercises?.length === 4, `(${start.body.exercises?.length})`);

// Khong duoc lo dap an ra client.
const leaked = JSON.stringify(start.body);
check("khong lo is_correct", !leaked.includes("isCorrect") && !leaked.includes("is_correct"));
check("khong lo pair_key", !leaked.includes("pairKey") && !leaked.includes("pair_key"));
check("khong lo correct_answer", !leaked.includes("correctAnswer") && !leaked.includes("correct_answer"));
check("khong lo phan biet token/distractor", !leaked.includes("distractor"));

console.log("\n=== 11. Tra loi dung tung cau (phep thu quyet dinh) ===");
async function answerFor(exerciseId) {
  const [[ex]] = await db.query(`SELECT type FROM exercises WHERE id=?`, [exerciseId]);
  const [opts] = await db.query(
    `SELECT id, role, pair_key, is_correct, position FROM exercise_options
      WHERE exercise_id=? ORDER BY position`, [exerciseId]);
  if (ex.type === "word_bank") return { optionIds: opts.filter(o => o.role === "token").map(o => o.id) };
  if (ex.type === "matching_pairs") {
    const L = opts.filter(o => o.role === "pair_left");
    const R = opts.filter(o => o.role === "pair_right");
    return { pairs: L.map(l => [l.id, R.find(r => r.pair_key === l.pair_key).id]) };
  }
  return { optionIds: [opts.find(o => o.is_correct === 1).id] };
}

const sid = start.body.session.id;
for (const ex of start.body.exercises) {
  const r = await student("POST", `/api/sessions/${sid}/answer`,
    { exerciseId: ex.id, answer: await answerFor(ex.id) });
  check(`cham dung: ${ex.type}`, r.body.correct === true, JSON.stringify(r.body).slice(0, 200));
}

const done = await student("POST", `/api/sessions/${sid}/complete`);
check("hoan thanh bai -> 200", done.status === 200, JSON.stringify(done.body).slice(0, 200));
check("duoc cong XP", done.body.xpEarned > 0, `(${done.body.xpEarned})`);
const st = await student("GET", "/api/me/stats");
check("con du 5 tim (khong sai cau nao)", st.body.hearts?.hearts === 5, `(${st.body.hearts?.hearts})`);

console.log("\n=== 12. Sua cau hoi va xem lai ===");
const readBack = await admin("GET", `/api/admin/exercises/${exerciseIds[0]}`);
check("doc lai word_bank", readBack.body.exercise?.tokens?.join(" ") === "I like apples", JSON.stringify(readBack.body.exercise?.tokens));
check("biet dang duoc dung o bai nao", readBack.body.usedIn?.length === 1, JSON.stringify(readBack.body.usedIn));

const edited = await admin("PUT", `/api/admin/exercises/${exerciseIds[0]}`, {
  ...drafts[0], tokens: ["I", "love", "apples"], distractors: ["hate"],
});
check("sua cau -> 200", edited.status === 200, JSON.stringify(edited.body));
const [after] = await db.query(
  `SELECT role, label FROM exercise_options WHERE exercise_id=? ORDER BY position`, [exerciseIds[0]]);
check("option cu bi thay het", after.length === 4, `(${after.length} hang)`);
check("thu tu token dung", after.filter(o => o.role === "token").map(o => o.label).join(" ") === "I love apples");

console.log("\n=== 13. Chan xoa gay mat du lieu ===");
const delCourse = await admin("DELETE", `/api/admin/courses/${courseId}`);
check("xoa khoa co hoc vien -> 409", delCourse.status === 409, `(nhan ${delCourse.status})`);
const delLesson = await admin("DELETE", `/api/admin/lessons/${lessonId}`);
check("xoa bai da co tien do -> 409", delLesson.status === 409, `(nhan ${delLesson.status})`);
const delUsed = await admin("DELETE", `/api/admin/exercises/${exerciseIds[0]}`);
check("xoa cau dang dung -> 409", delUsed.status === 409, `(nhan ${delUsed.status})`);

console.log("\n=== 14. Don dep ===");
await db.query(`DELETE FROM users WHERE username IN (?,?)`, [adminAcc.username, stuAcc.username]);
await db.query(`DELETE FROM courses WHERE id=?`, [courseId]);
const [[left]] = await db.query(`SELECT COUNT(*) AS n FROM exercises WHERE course_id=?`, [courseId]);
check("xoa sach du lieu thu", left.n === 0, `(con ${left.n})`);

console.log(`\n${pass} dat / ${fail} loi`);
await db.end();
process.exit(fail === 0 ? 0 : 1);
