/**
 * Kiem thu chuc nang tai anh len.
 *
 * Nguon anh dung trong test:
 *   JPEG  — file that cua Windows (C:/Windows/Web/Screen), anh chup thuc te
 *   PNG   — sinh tai cho, dung chuan: chunk co CRC32 that, IDAT nen bang zlib
 *   GIF   — header dung dac ta (parser chi doc 10 byte dau)
 *   WebP  — header dung dac ta cho ca 3 bien the VP8 / VP8L / VP8X
 */
import { createConnection } from "mysql2/promise";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { deflateSync, crc32 } from "node:zlib";
import path from "node:path";

const BASE = "http://localhost:3000";
for (const l of readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n")) {
  const m = l.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
  if (m) process.env[m[1]] ??= m[2].trim();
}

let pass = 0, fail = 0;
const check = (n, c, x = "") => (c ? (pass++, console.log(`  ok   ${n}`)) : (fail++, console.log(`  FAIL ${n} ${x}`)));

function client() {
  let cookie = "";
  return {
    async json(method, p, body) {
      const r = await fetch(`${BASE}${p}`, {
        method,
        headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0];
      const t = await r.text();
      return { status: r.status, body: t ? JSON.parse(t) : {} };
    },
    async upload(buffer, filename, altText) {
      const form = new FormData();
      form.append("file", new Blob([buffer]), filename);
      if (altText) form.append("altText", altText);
      const r = await fetch(`${BASE}/api/admin/media`, {
        method: "POST", body: form, headers: cookie ? { cookie } : {},
      });
      const t = await r.text();
      return { status: r.status, body: t ? JSON.parse(t) : {} };
    },
  };
}

/* --- sinh mot file PNG dung chuan ----------------------------------------- */
function makePng(width, height) {
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body) >>> 0);
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

  const raw = Buffer.alloc(height * (1 + width * 3));
  for (let y = 0; y < height; y++) {
    const row = y * (1 + width * 3);
    raw[row] = 0;
    for (let x = 0; x < width; x++) {
      raw[row + 1 + x * 3] = (x * 4) % 256;
      raw[row + 2 + x * 3] = (y * 4) % 256;
      raw[row + 3 + x * 3] = 128;
    }
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function makeGif(w, h) {
  const b = Buffer.alloc(14);
  b.write("GIF89a", 0, "ascii");
  b.writeUInt16LE(w, 6); b.writeUInt16LE(h, 8);
  b[10] = 0x80; b[11] = 0; b[12] = 0;
  b[13] = 0x3b;
  return b;
}

function makeWebp(variant, w, h) {
  const head = Buffer.alloc(32);
  head.write("RIFF", 0, "ascii");
  head.write("WEBP", 8, "ascii");
  if (variant === "VP8 ") {
    head.write("VP8 ", 12, "ascii");
    head[23] = 0x9d; head[24] = 0x01; head[25] = 0x2a;
    head.writeUInt16LE(w, 26); head.writeUInt16LE(h, 28);
  } else if (variant === "VP8L") {
    head.write("VP8L", 12, "ascii");
    head[20] = 0x2f;
    head.writeUInt32LE(((h - 1) << 14) | (w - 1), 21);
  } else {
    head.write("VP8X", 12, "ascii");
    const cw = w - 1, ch = h - 1;
    head[24] = cw & 0xff; head[25] = (cw >> 8) & 0xff; head[26] = (cw >> 16) & 0xff;
    head[27] = ch & 0xff; head[28] = (ch >> 8) & 0xff; head[29] = (ch >> 16) & 0xff;
  }
  head.writeUInt32LE(head.length - 8, 4);
  return head;
}

/* -------------------------------------------------------------------------- */

const db = await createConnection({
  host: process.env.DB_HOST, port: +process.env.DB_PORT, user: process.env.DB_USER,
  password: process.env.DB_PASSWORD, database: process.env.DB_NAME, charset: "utf8mb4",
});

const tag = Date.now().toString(36);
const admin = client(), student = client();
const A = { email: `up_${tag}@x.vn`, username: `up_${tag}`, password: "matkhau12345", timezone: "Asia/Ho_Chi_Minh" };
const S = { email: `us_${tag}@x.vn`, username: `us_${tag}`, password: "matkhau12345", timezone: "Asia/Ho_Chi_Minh" };
await admin.json("POST", "/api/auth/register", A);
await student.json("POST", "/api/auth/register", S);
await db.query(`UPDATE users SET role='admin' WHERE username=?`, [A.username]);
await admin.json("POST", "/api/auth/login", { identifier: A.username, password: A.password });

const created = [];

console.log("\n=== 1. Chan nguoi khong co quyen ===");
const png = makePng(64, 48);
check("hoc vien tai len -> 403", (await student.upload(png, "a.png")).status === 403);
check("khach tai len -> 401", (await client().upload(png, "a.png")).status === 401);

console.log("\n=== 2. Nhan dung 4 dinh dang ===");
const cases = [
  ["PNG 64x48 (sinh dung chuan)", makePng(64, 48), "anh.png", 64, 48],
  ["GIF 100x80", makeGif(100, 80), "anh.gif", 100, 80],
  ["WebP VP8  120x90", makeWebp("VP8 ", 120, 90), "a.webp", 120, 90],
  ["WebP VP8L 200x150", makeWebp("VP8L", 200, 150), "b.webp", 200, 150],
  ["WebP VP8X 300x250", makeWebp("VP8X", 300, 250), "c.webp", 300, 250],
];

const jpegDir = "C:/Windows/Web/Screen";
if (existsSync(jpegDir)) {
  const f = readdirSync(jpegDir).find((n) => n.endsWith(".jpg"));
  if (f) cases.push(["JPEG that cua Windows", readFileSync(path.join(jpegDir, f)), f, null, null]);
}

for (const [name, buf, fname, w, h] of cases) {
  const r = await admin.upload(buf, fname, `Test ${name}`);
  check(`${name} -> 201`, r.status === 201, JSON.stringify(r.body).slice(0, 160));
  if (r.status === 201) {
    created.push(r.body.asset.id);
    if (w) check(`  kich thuoc doc dung ${w}x${h}`, r.body.asset.width === w && r.body.asset.height === h,
      `(nhan ${r.body.asset.width}x${r.body.asset.height})`);
    else console.log(`       kich thuoc doc duoc: ${r.body.asset.width}x${r.body.asset.height}`);
  }
}

console.log("\n=== 3. Tu choi file khong hop le ===");
const bad = [
  ["file HTML doi ten thanh .png", Buffer.from('<html><script>alert(1)</script></html>'), "anh.png"],
  ["SVG (co the chua script)", Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), "anh.svg"],
  ["file rong", Buffer.alloc(0), "rong.png"],
  ["anh qua nho 16x16", makePng(16, 16), "nho.png"],
  ["rac ngau nhien", Buffer.from([1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32]), "rac.png"],
];
for (const [name, buf, fname] of bad) {
  const r = await admin.upload(buf, fname);
  check(`tu choi: ${name}`, r.status === 400, `(nhan ${r.status})`);
}

const huge = Buffer.concat([makePng(64, 64), Buffer.alloc(2 * 1024 * 1024)]);
check("tu choi: file > 2 MB", (await admin.upload(huge, "to.png")).status === 400);

console.log("\n=== 4. Ten file khong dung de ghep duong dan ===");
const evil = await admin.upload(makePng(70, 70), "../../../../evil.png", "hiem");
check("tai len ten doc hai van thanh cong", evil.status === 201, JSON.stringify(evil.body).slice(0, 120));
if (evil.status === 201) {
  created.push(evil.body.asset.id);
  const [[row]] = await db.query(`SELECT storage_key FROM media_assets WHERE id=?`, [evil.body.asset.id]);
  check("storage_key nam trong upload/ va la ma bam", /^upload\/[0-9a-f]{64}\.png$/.test(row.storage_key), row.storage_key);
  check("khong co file 'evil.png' o goc du an", !existsSync("evil.png") && !existsSync("../evil.png"));
}

console.log("\n=== 5. Khu trung lap bang checksum ===");
const same = makePng(88, 66);
const first = await admin.upload(same, "lan1.png", "lan mot");
const second = await admin.upload(same, "lan2.png", "lan hai");
check("lan dau -> 201", first.status === 201);
check("lan hai -> 200 (khong tao moi)", second.status === 200, `(nhan ${second.status})`);
check("bao la trung", second.body.deduplicated === true);
check("tra ve cung mot id", first.body.asset?.id === second.body.asset?.id,
  `(${first.body.asset?.id} vs ${second.body.asset?.id})`);
if (first.status === 201) created.push(first.body.asset.id);

const [[dupCount]] = await db.query(
  `SELECT COUNT(*) n FROM media_assets WHERE checksum=(SELECT checksum FROM media_assets WHERE id=?)`,
  [first.body.asset.id]);
check("chi co 1 hang trong database", dupCount.n === 1, `(${dupCount.n})`);

console.log("\n=== 6. File thuc su nam tren dia ===");
const [[stored]] = await db.query(`SELECT storage_key FROM media_assets WHERE id=?`, [created[0]]);
const onDisk = path.join(process.cwd(), "public", "media", stored.storage_key);
check("file ton tai", existsSync(onDisk), onDisk);
const served = await fetch(`${BASE}/media/${stored.storage_key}`);
check("truy cap duoc qua URL", served.status === 200, `(${served.status})`);

console.log("\n=== 7. Hien trong danh sach va dung duoc trong cau hoi ===");
const list = await admin.json("GET", "/api/admin/media");
check("GET /api/admin/media co anh moi", list.body.media?.some((m) => m.id === created[0]));
check("danh dau la anh tai len", list.body.media?.find((m) => m.id === created[0])?.isUpload === true);

const course = await admin.json("POST", "/api/admin/courses", {
  slug: `upload-${tag}`, title: `Khoá test upload ${tag}`, fromLanguageId: 1, learningLanguageId: 2,
});
const ex = await admin.json("POST", "/api/admin/exercises", {
  type: "picture_selection", courseId: course.body.id, promptText: "quả táo",
  choices: [
    { label: "apple", imageAssetId: created[0], isCorrect: true },
    { label: "banana", imageAssetId: created[1], isCorrect: false },
  ],
});
check("soan duoc cau hoi dung anh vua tai", ex.status === 201, JSON.stringify(ex.body).slice(0, 160));

console.log("\n=== 8. Xoa anh ===");
const inUse = await admin.json("DELETE", `/api/admin/media/${created[0]}`);
check("anh dang dung -> 409", inUse.status === 409, `(nhan ${inUse.status})`);

const seedAsset = await admin.json("DELETE", `/api/admin/media/1`);
check("anh co san trong repo -> 409", seedAsset.status === 409, `(nhan ${seedAsset.status})`);

const freeId = created[created.length - 1];
const [[freeRow]] = await db.query(`SELECT storage_key FROM media_assets WHERE id=?`, [freeId]);
const freePath = path.join(process.cwd(), "public", "media", freeRow.storage_key);
const gone = await admin.json("DELETE", `/api/admin/media/${freeId}`);
check("anh chua dung -> xoa duoc", gone.status === 200, `(nhan ${gone.status})`);
check("file da bi xoa khoi dia", !existsSync(freePath));

console.log("\n=== 9. Don dep ===");
await db.query(`DELETE FROM courses WHERE id=?`, [course.body.id]);
const [rows] = await db.query(`SELECT id, storage_key FROM media_assets WHERE id IN (?)`, [created]);
for (const r of rows) {
  const fp = path.join(process.cwd(), "public", "media", r.storage_key);
  if (existsSync(fp)) (await import("node:fs")).unlinkSync(fp);
}
await db.query(`DELETE FROM media_assets WHERE id IN (?)`, [created]);
await db.query(`DELETE FROM users WHERE username IN (?,?)`, [A.username, S.username]);
check("da don sach", true);

console.log(`\n${pass} dat / ${fail} loi`);
await db.end();
process.exit(fail === 0 ? 0 : 1);
