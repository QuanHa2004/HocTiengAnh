/**
 * Kiem tra toan bo API tu dau den cuoi.
 *
 *   node scripts/smoke-api.mjs [baseUrl]
 *
 * Script tu tra dap an dung TRUC TIEP tu MySQL — dung de nhan manh rang client
 * khong the lam vay: payload bai hoc gui xuong trinh duyet khong he chua dap an.
 */
import { createConnection } from "mysql2/promise";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createClient, DEFAULT_BASE } from "./lib/api-client.mjs";

// Doc .env.local don gian (khong dung dotenv de script chay doc lap)
for (const line of readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n")) {
  const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
  if (m) process.env[m[1]] ??= m[2].trim();
}

const client = createClient(process.argv[2] ?? DEFAULT_BASE);
let passed = 0;
let failed = 0;

function check(label, condition, extra = "") {
  if (condition) {
    passed++;
    console.log(`  \x1b[32mPASS\x1b[0m  ${label}`);
  } else {
    failed++;
    console.log(`  \x1b[31mFAIL\x1b[0m  ${label} ${extra}`);
  }
}

function section(title) {
  console.log(`\n\x1b[1m${title}\x1b[0m`);
}

const api = (method, path, body) => client.request(method, path, body);

/** Tra dap an dung tu database — mo phong vai tro cua server khi cham bai. */
async function correctAnswerFor(db, exerciseId) {
  const [[ex]] = await db.query(`SELECT type, grader FROM exercises WHERE id = ?`, [exerciseId]);
  const [options] = await db.query(
    `SELECT id, role, pair_key, is_correct, position
       FROM exercise_options WHERE exercise_id = ? ORDER BY position`,
    [exerciseId],
  );

  switch (ex.type) {
    case "word_bank":
      return {
        optionIds: options.filter((o) => o.role === "token").map((o) => o.id),
      };
    case "matching_pairs": {
      const lefts = options.filter((o) => o.role === "pair_left");
      const rights = options.filter((o) => o.role === "pair_right");
      return {
        pairs: lefts.map((l) => [
          l.id,
          rights.find((r) => r.pair_key === l.pair_key).id,
        ]),
      };
    }
    default:
      return { optionIds: [options.find((o) => o.is_correct === 1).id] };
  }
}

/** Mot dap an chac chan SAI, de test tru tim. */
async function wrongAnswerFor(db, exerciseId) {
  const [[ex]] = await db.query(`SELECT type FROM exercises WHERE id = ?`, [exerciseId]);
  const [options] = await db.query(
    `SELECT id, role, pair_key, is_correct FROM exercise_options WHERE exercise_id = ? ORDER BY position`,
    [exerciseId],
  );

  if (ex.type === "word_bank") {
    return { optionIds: options.filter((o) => o.role === "token").map((o) => o.id).reverse() };
  }
  if (ex.type === "matching_pairs") {
    const lefts = options.filter((o) => o.role === "pair_left");
    const rights = options.filter((o) => o.role === "pair_right");
    // Noi lech mot buoc -> chac chan sai
    return { pairs: lefts.map((l, i) => [l.id, rights[(i + 1) % rights.length].id]) };
  }
  return { optionIds: [options.find((o) => o.is_correct !== 1).id] };
}

async function main() {
  const db = await createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });

  const suffix = Date.now().toString(36);
  const account = {
    email: `smoke_${suffix}@example.com`,
    username: `smoke_${suffix}`,
    password: "matkhau-rat-manh",
    timezone: "Asia/Ho_Chi_Minh",
  };

  section("1. Health & xac thuc");
  const health = await api("GET", "/api/health");
  check("GET /api/health -> healthy", health.body.status === "healthy");

  const noCsrf = await fetch(`${client.base}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ identifier: "khong-ai", password: "x" }),
  });
  check("POST thieu CSRF token -> 403", noCsrf.status === 403, `(nhan ${noCsrf.status})`);

  const guard = await api("GET", "/api/me/stats");
  check("Chua dang nhap -> 401", guard.status === 401, `(nhan ${guard.status})`);

  const reg = await api("POST", "/api/auth/register", account);
  check("POST /api/auth/register -> 201", reg.status === 201, JSON.stringify(reg.body).slice(0, 120));
  check("Cookie phien duoc dat", client.hasCookie("ht_session"));

  const dup = await api("POST", "/api/auth/register", account);
  check("Dang ky trung email -> 409", dup.status === 409);

  const weak = await api("POST", "/api/auth/register", { ...account, email: "a@b.co", password: "123" });
  check("Mat khau yeu -> 422", weak.status === 422);

  const me = await api("GET", "/api/auth/me");
  check("GET /api/auth/me tra dung user", me.body.user?.username === account.username);

  section("2. Khoa hoc & learning path");
  const courses = await api("GET", "/api/courses");
  const course = courses.body.courses?.[0];
  check("GET /api/courses co khoa hoc", course?.id === 1, JSON.stringify(courses.body).slice(0, 120));

  const enroll = await api("POST", `/api/courses/${course.id}/enroll`, { setAsCurrent: true });
  check("POST enroll -> 200", enroll.status === 200);

  const path1 = await api("GET", `/api/courses/${course.id}/path`);
  const lessons1 = path1.body.sections?.flatMap((s) => s.units).flatMap((u) => u.lessons) ?? [];
  // Khong gan cung so node: noi dung khoa hoc se con duoc bo sung.
  check("Path tra ve day du node", lessons1.length >= 3, `(nhan ${lessons1.length})`);
  check(
    "Phan dau tien co du bai",
    path1.body.sections?.[0]?.units?.[0]?.lessons?.length ===
      path1.body.sections?.[0]?.units?.[0]?.lessonCount,
  );
  check("Node 1 = active", lessons1[0]?.status === "active");
  check("Node 2 = locked", lessons1[1]?.status === "locked");
  check("currentLessonId tro toi node dang mo", path1.body.currentLessonId === lessons1[0]?.lessonId);

  // Lay id bai tu cay bai hoc thay vi ghi cung 1/2/3: noi dung co the da duoc sua
  // qua trang quan tri (bo xuat ban, them bai) ma thu tu tren cay van la su that.
  const [node1, node2, node3] = lessons1;

  section("3. Chan truy cap bai bi khoa");
  const locked = await api("POST", `/api/lessons/${node3.lessonId}/start`, { idempotencyKey: randomUUID() });
  check("Vao thang node 3 -> LESSON_LOCKED", locked.body.error?.code === "LESSON_LOCKED", JSON.stringify(locked.body).slice(0, 120));

  section("4. Bat dau bai hoc & kiem tra ro ri dap an");
  const key1 = randomUUID();
  const start = await api("POST", `/api/lessons/${node1.lessonId}/start`, { idempotencyKey: key1 });
  check("POST start -> 201", start.status === 201, JSON.stringify(start.body).slice(0, 150));
  check("Nhan du 5 cau hoi", start.body.exercises?.length === 5);
  check("Tim ban dau = 5", start.body.hearts?.hearts === 5);

  const payload = JSON.stringify(start.body);
  check("Payload KHONG chua is_correct", !payload.includes("is_correct"));
  check("Payload KHONG chua correct_answer", !payload.includes("correctAnswer") && !payload.includes("correct_answer"));
  check("Payload KHONG chua pair_key", !payload.includes("pair_key") && !payload.includes("pairKey"));
  check("Payload KHONG lo role token/distractor", !payload.includes("distractor"));

  const types = start.body.exercises.map((e) => e.type);
  check("Du 4 dang bai", new Set(types).size === 4, `(${types.join(", ")})`);

  const resume = await api("POST", `/api/lessons/${node1.lessonId}/start`, { idempotencyKey: key1 });
  check("Gui lai cung idempotencyKey -> phien cu", resume.body.resumed === true && resume.body.session.id === start.body.session.id);

  const sessionId = start.body.session.id;
  const exercises = start.body.exercises;

  section("5. Cham bai & tru tim");
  const wrong = await api("POST", `/api/sessions/${sessionId}/answer`, {
    exerciseId: exercises[0].id,
    answer: await wrongAnswerFor(db, exercises[0].id),
    timeMs: 3000,
  });
  check("Tra loi sai -> correct=false", wrong.body.correct === false, JSON.stringify(wrong.body).slice(0, 150));
  check("Tra loi sai -> tru 1 tim (con 4)", wrong.body.hearts?.hearts === 4);
  check("Tra loi sai -> tra ve dap an dung", typeof wrong.body.expected === "string" && wrong.body.expected.length > 0);
  check("Co dem nguoc hoi tim", typeof wrong.body.hearts?.secondsToNextHeart === "number");

  const foreign = await api("POST", `/api/sessions/${sessionId}/answer`, {
    exerciseId: 6, // cau chi thuoc bai 2 va bai 3
    answer: { optionIds: [1] },
  });
  check("Gui cau ngoai bai -> BAD_REQUEST", foreign.body.error?.code === "BAD_REQUEST");

  const early = await api("POST", `/api/sessions/${sessionId}/complete`);
  check("Hoan thanh khi chua du -> SESSION_INCOMPLETE", early.body.error?.code === "SESSION_INCOMPLETE");

  let last;
  for (const ex of exercises) {
    last = await api("POST", `/api/sessions/${sessionId}/answer`, {
      exerciseId: ex.id,
      answer: await correctAnswerFor(db, ex.id),
      timeMs: 2500,
    });
    if (last.body.correct !== true) {
      check(`Tra loi dung cau ${ex.type}`, false, JSON.stringify(last.body).slice(0, 150));
    }
  }
  check("Tra loi dung ca 5 cau", last.body.correct === true && last.body.finished === true);
  check("Tien do dat 5/5", last.body.progress?.correct === 5 && last.body.progress?.total === 5);
  check("Khong lo dap an khi tra loi dung", last.body.expected === null);

  section("6. Hoan thanh bai hoc");
  const complete = await api("POST", `/api/sessions/${sessionId}/complete`);
  check("POST complete -> 200", complete.status === 200, JSON.stringify(complete.body).slice(0, 150));
  check("Nhan 10 XP (sai 1 cau nen khong co bonus)", complete.body.xpEarned === node1.xpReward, `(nhan ${complete.body.xpEarned})`);
  check("Streak = 1", complete.body.streak === 1);
  check("perfect = false vi da mat tim", complete.body.perfect === false);

  const again = await api("POST", `/api/sessions/${sessionId}/complete`);
  check("Goi complete lan 2 -> SESSION_NOT_ACTIVE", again.body.error?.code === "SESSION_NOT_ACTIVE");

  const path2 = await api("GET", `/api/courses/${course.id}/path`);
  const lessons2 = path2.body.sections.flatMap((s) => s.units).flatMap((u) => u.lessons);
  check("Node 1 -> completed", lessons2[0].status === "completed");
  check("Node 2 -> active (da mo khoa)", lessons2[1].status === "active");
  check("Unit dem 1/3 bai", path2.body.sections[0].units[0].lessonsCompleted === 1);

  section("7. Bai hoan hao co thuong bonus");
  const key2 = randomUUID();
  const s2 = await api("POST", `/api/lessons/${node2.lessonId}/start`, { idempotencyKey: key2 });
  check("Bat dau bai 2 -> 201", s2.status === 201, JSON.stringify(s2.body).slice(0, 120));
  for (const ex of s2.body.exercises) {
    await api("POST", `/api/sessions/${s2.body.session.id}/answer`, {
      exerciseId: ex.id,
      answer: await correctAnswerFor(db, ex.id),
    });
  }
  const c2 = await api("POST", `/api/sessions/${s2.body.session.id}/complete`);
  check("Khong mat tim -> XP bai + 5 bonus", c2.body.xpEarned === node2.xpReward + 5, `(nhan ${c2.body.xpEarned})`);
  check("perfect = true", c2.body.perfect === true);
  check("Streak van = 1 (cung ngay)", c2.body.streak === 1);

  section("8. Luyen tap hoi tim");
  const practice = await api("POST", "/api/practice/start", {
    idempotencyKey: randomUUID(),
    exerciseCount: 3,
  });
  check("POST practice/start -> 201", practice.status === 201, JSON.stringify(practice.body).slice(0, 150));
  check("Boc 3 cau tu bai da hoc", practice.body.exercises?.length === 3);

  const pid = practice.body.session.id;
  const pWrong = await api("POST", `/api/sessions/${pid}/answer`, {
    exerciseId: practice.body.exercises[0].id,
    answer: await wrongAnswerFor(db, practice.body.exercises[0].id),
  });
  check("Luyen tap: sai KHONG bi tru tim", pWrong.body.correct === false && pWrong.body.hearts.hearts === 4);

  for (const ex of practice.body.exercises) {
    await api("POST", `/api/sessions/${pid}/answer`, {
      exerciseId: ex.id,
      answer: await correctAnswerFor(db, ex.id),
    });
  }
  const pc = await api("POST", `/api/sessions/${pid}/complete`);
  check("Luyen tap xong -> hoi 1 tim (4 -> 5)", pc.body.hearts.hearts === 5, `(nhan ${pc.body.hearts.hearts})`);
  check("Luyen tap -> 5 XP", pc.body.xpEarned === 5);

  section("9. Chi so, cai dat, lich su");
  const stats = await api("GET", "/api/me/stats");
  check("GET /api/me/stats -> tong XP = 30", stats.body.xp?.total === node1.xpReward + node2.xpReward + 5 + 5, `(nhan ${stats.body.xp?.total})`);
  check("today_xp = tong XP hom nay", stats.body.xp?.today === stats.body.xp?.total);
  check("Da hoc hom nay", stats.body.streak?.activeToday === true);
  check("Tim day -> khong con dem nguoc", stats.body.hearts?.secondsToNextHeart === null);
  check("Co co ngon ngu o header", typeof stats.body.course?.flag === "string");

  const patch = await api("PATCH", "/api/me/settings", { soundEffects: false, theme: "dark" });
  check("PATCH settings", patch.body.settings?.soundEffects === false && patch.body.settings?.theme === "dark");

  const goal = await api("PATCH", "/api/me/goal", { dailyXpGoal: 50 });
  check("PATCH muc tieu XP ngay", goal.status === 200);
  const stats2 = await api("GET", "/api/me/stats");
  check("Muc tieu ngay = 50, chua dat", stats2.body.xp?.dailyGoal === 50 && stats2.body.xp?.goalMet === false);

  const history = await api("GET", "/api/me/history?limit=10");
  check("GET /api/me/history co 3 phien", history.body.sessions?.length === 3, `(nhan ${history.body.sessions?.length})`);

  const firstUnit = path1.body.sections[0].units[0];
  const unit = await api("GET", `/api/units/${firstUnit.unitId}`);
  check("GET /api/units/:id dem dung so bai da xong", unit.body.unit?.lessonsCompleted === Math.min(2, firstUnit.lessons.length));

  section("10. Bo do bai & dang xuat");
  const s3 = await api("POST", `/api/lessons/${node3.lessonId}/start`, { idempotencyKey: randomUUID() });
  check("Node 3 gio da mo khoa", s3.status === 201, JSON.stringify(s3.body).slice(0, 120));
  const activeNow = await api("GET", "/api/sessions/active");
  check("GET /api/sessions/active tim thay phien dang do", activeNow.body.session?.id === s3.body.session.id);
  const abandon = await api("POST", `/api/sessions/${s3.body.session.id}/abandon`);
  check("POST abandon", abandon.body.state === "abandoned");
  const activeAfter = await api("GET", "/api/sessions/active");
  check("Khong con phien dang do", activeAfter.body.session === null);

  const logout = await api("POST", "/api/auth/logout");
  check("POST logout", logout.body.success === true);
  check("Logout xoa cookie phien", !client.hasCookie("ht_session"));
  const after = await api("GET", "/api/auth/me");
  check("Sau logout -> user = null", after.body.user === null);

  await db.query(`DELETE FROM users WHERE username = ?`, [account.username]);
  await db.end();

  console.log(`\n\x1b[1mKet qua: ${passed} pass, ${failed} fail\x1b[0m\n`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error("\nScript loi:", error);
  process.exit(1);
});
