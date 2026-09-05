/**
 * Doi vai tro cua mot tai khoan.
 *
 *   npm run role -- demo admin      cap quyen quan tri
 *   npm run role -- demo editor     chi duoc soan noi dung
 *   npm run role -- demo learner    tra ve hoc vien binh thuong
 *   npm run role                    liet ke cac tai khoan khong phai hoc vien
 *
 * Vi sao phai co script rieng: khi database vua dung xong, MOI tai khoan deu la
 * 'learner' (gia tri mac dinh cua cot users.role). Khong co admin dau tien thi
 * khong ai vao duoc /admin, va cung khong nen mo mot endpoint "tu phong admin"
 * — bat ky ai biet duong dan do deu chiem duoc quyen. Cach an toan la doi hoi
 * quyen truy cap database, thu ma chi nguoi van hanh may chu moi co.
 */
import { createConnection } from "mysql2/promise";
import { readFileSync } from "node:fs";

const root = new URL("..", import.meta.url);

for (const line of readFileSync(new URL(".env.local", root), "utf8").split("\n")) {
  const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
  if (m) process.env[m[1]] ??= m[2].trim();
}

const ROLES = ["learner", "editor", "admin"];
const [identifier, role] = process.argv.slice(2);

const db = await createConnection({
  host: process.env.DB_HOST ?? "127.0.0.1",
  port: Number(process.env.DB_PORT ?? 3306),
  user: process.env.DB_USER ?? "root",
  password: process.env.DB_PASSWORD ?? "",
  database: process.env.DB_NAME ?? "hoctienganh",
  charset: "utf8mb4",
});

// Khong co tham so: liet ke ai dang co quyen, de kiem tra nhanh.
if (!identifier) {
  const [rows] = await db.query(
    `SELECT username, email, role FROM users
      WHERE role <> 'learner' AND status = 'active' ORDER BY role, username`,
  );
  if (rows.length === 0) {
    console.log("Chua co tai khoan quan tri nao.");
    console.log('Cap quyen bang: npm run role -- <ten-dang-nhap> admin');
  } else {
    console.log("Tai khoan co quyen soan noi dung:\n");
    for (const r of rows) console.log(`  ${r.role.padEnd(8)} ${r.username}  <${r.email}>`);
  }
  await db.end();
  process.exit(0);
}

if (!ROLES.includes(role)) {
  console.error(`Vai tro khong hop le: ${role ?? "(thieu)"}`);
  console.error(`Chon mot trong: ${ROLES.join(", ")}`);
  await db.end();
  process.exit(1);
}

// Cho phep goi bang ten dang nhap hoac email — nguoi van hanh nho cai nao thi dung cai do.
const [result] = await db.query(
  `UPDATE users SET role = ? WHERE username = ? OR email = ?`,
  [role, identifier, identifier],
);

if (result.affectedRows === 0) {
  console.error(`Khong tim thay tai khoan: ${identifier}`);
  await db.end();
  process.exit(1);
}

console.log(`Da dat vai tro "${role}" cho ${identifier}.`);
if (role !== "learner") {
  console.log("Dang xuat roi dang nhap lai de giao dien nhan quyen moi.");
}

await db.end();
