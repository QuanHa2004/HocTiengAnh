/**
 * Tao san tai khoan quan tri: admin / 123456
 *
 *   npm run seed:admin
 *
 * Chay lai bao nhieu lan cung duoc: neu tai khoan da co thi script dat lai mat
 * khau va vai tro, khong bao loi trung.
 *
 * VI SAO KHONG GOI /api/auth/register NHU scripts/seed-demo-user.mjs
 * "123456" chi co 6 ky tu, ma registerSchema bat buoc toi thieu 8. Ha muc toi
 * thieu xuong chi de tao mot tai khoan se lam yeu mat khau cua MOI nguoi dung,
 * nen script nay ghi thang vao MySQL.
 *
 * Doi lai phai nhan ban ham bam mat khau cua backend (ScryptPasswordEncoder
 * trong module identity, viet bang Java). Nguy co la hai ben lech nhau ma khong
 * ai biet — tai khoan tao ra se khong dang nhap duoc. Vi vay buoc cuoi script tu
 * goi /api/auth/login de CHUNG MINH ma bam nay tuong thich voi backend that.
 * Lech la bao loi ngay, khong am tham.
 */
import { createConnection } from "mysql2/promise";
import { randomBytes, scryptSync } from "node:crypto";
import { readFileSync } from "node:fs";
import { createClient, DEFAULT_BASE } from "./lib/api-client.mjs";

const ACCOUNT = {
  username: "admin",
  password: "123456",
  email: "admin@hoctienganh.vn",
  displayName: "Quản trị viên",
  timezone: "Asia/Ho_Chi_Minh",
  role: "admin",
};

const client = createClient(process.argv[2] ?? DEFAULT_BASE);
const FRONTEND = process.env.FRONTEND_URL ?? "http://localhost:5173";

for (const line of readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n")) {
  const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
  if (m) process.env[m[1]] ??= m[2].trim();
}

if (process.env.NODE_ENV === "production") {
  console.error("Tu choi chay o moi truong production: mat khau nay qua yeu.");
  process.exit(1);
}

/* --- Phai khop TUNG THAM SO voi ScryptPasswordEncoder cua backend ---------- */
const SCRYPT_N = 32768;
const SCRYPT_r = 8;
const SCRYPT_p = 1;
const KEY_LEN = 64;

function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = scryptSync(password.normalize("NFKC"), salt, KEY_LEN, {
    N: SCRYPT_N,
    r: SCRYPT_r,
    p: SCRYPT_p,
    maxmem: 128 * SCRYPT_N * SCRYPT_r * 2,
  });
  return `scrypt$${SCRYPT_N}$${SCRYPT_r}$${SCRYPT_p}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

/* --- ULID cho cot public_id, giong shared/util/Ulid.java cua backend -------- */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

function ulid(now = Date.now()) {
  let time = "";
  let t = now;
  for (let i = 0; i < 10; i++) {
    time = ALPHABET[t % 32] + time;
    t = Math.floor(t / 32);
  }
  const bytes = randomBytes(16);
  let random = "";
  for (let i = 0; i < 16; i++) random += ALPHABET[bytes[i] % 32];
  return time + random;
}

/* -------------------------------------------------------------------------- */

const db = await createConnection({
  host: process.env.DB_HOST ?? "127.0.0.1",
  port: Number(process.env.DB_PORT ?? 3306),
  user: process.env.DB_USER ?? "root",
  password: process.env.DB_PASSWORD ?? "",
  database: process.env.DB_NAME ?? "hoctienganh",
  charset: "utf8mb4",
});

// Ghi danh luon vao khoa hoc dau tien de dang nhap xong la hoc duoc ngay.
const [[course]] = await db.query(
  `SELECT id FROM courses WHERE status = 'published' ORDER BY position, id LIMIT 1`,
);
const courseId = course?.id ?? null;

const [[existing]] = await db.query(
  `SELECT id FROM users WHERE username = ? OR email = ? LIMIT 1`,
  [ACCOUNT.username, ACCOUNT.email],
);

await db.beginTransaction();
try {
  let userId;

  if (existing) {
    userId = existing.id;
    // Dat lai mat khau + vai tro, va mo khoa neu tai khoan tung bi khoa.
    await db.query(
      `UPDATE users
          SET password_hash = ?, role = ?, status = 'active', deleted_at = NULL
        WHERE id = ?`,
      [hashPassword(ACCOUNT.password), ACCOUNT.role, userId],
    );
    console.log(`Tai khoan "${ACCOUNT.username}" da co — da dat lai mat khau va vai tro.`);
  } else {
    const [result] = await db.query(
      `INSERT INTO users
         (public_id, email, password_hash, username, display_name, timezone, role, current_course_id)
       VALUES (?,?,?,?,?,?,?,?)`,
      [
        ulid(),
        ACCOUNT.email,
        hashPassword(ACCOUNT.password),
        ACCOUNT.username,
        ACCOUNT.displayName,
        ACCOUNT.timezone,
        ACCOUNT.role,
        courseId,
      ],
    );
    userId = result.insertId;
    console.log(`Da tao tai khoan "${ACCOUNT.username}".`);
  }

  // Ba bang nay phai day du: thieu hang user_stats thi dang nhap duoc nhung
  // khong co tim, va moi loi goi sp_sync_hearts sau do deu rong.
  await db.query(`INSERT IGNORE INTO user_stats    (user_id) VALUES (?)`, [userId]);
  await db.query(`INSERT IGNORE INTO user_settings (user_id) VALUES (?)`, [userId]);
  if (courseId) {
    await db.query(
      `INSERT IGNORE INTO user_courses (user_id, course_id) VALUES (?,?)`,
      [userId, courseId],
    );
  }

  await db.commit();
} catch (error) {
  await db.rollback();
  console.error("That bai:", error.message);
  await db.end();
  process.exit(1);
}

await db.end();

/* --- Chung minh ma bam tuong thich voi backend ----------------------------- */
const res = await client
  .request("POST", "/api/auth/login", { identifier: ACCOUNT.username, password: ACCOUNT.password })
  .catch(() => null);

if (!res) {
  console.log("\nChua kiem tra dang nhap duoc vi backend chua chay.");
  console.log(`Chay backend (cd backend && ./mvnw spring-boot:run) roi chay lai lenh nay de xac nhan.`);
} else if (res.status === 200) {
  console.log("Da kiem tra: dang nhap thanh cong.");
} else {
  console.error(`\nLOI: dang nhap that bai (${res.status}).`);
  console.error("Ma bam trong script nay khong con khop voi ScryptPasswordEncoder");
  console.error("cua backend (module identity). Hay dong bo lai hai ben.");
  process.exit(1);
}

console.log(`\n  Tai khoan : ${ACCOUNT.username}`);
console.log(`  Mat khau  : ${ACCOUNT.password}`);
console.log(`  Vai tro   : ${ACCOUNT.role}`);
console.log(`\nDang nhap tai ${FRONTEND}/login roi vao ${FRONTEND}/admin de soan noi dung.`);
console.log("Mat khau nay chi dung cho may cua ban — doi truoc khi dua len may chu that.");
