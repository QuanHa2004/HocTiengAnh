/**
 * Dung database tu dau: chay lan luot cac file trong db/schema/ roi db/seed/.
 *
 *   npm run db:setup          tao neu chua co (bo qua neu da ton tai)
 *   npm run db:reset          XOA database roi tao lai tu dau
 *
 * Khong goi mysql CLI de khong phu thuoc vao PATH cua may — chi can .env.local.
 */
import { createConnection } from "mysql2/promise";
import { readFileSync } from "node:fs";
import path from "node:path";

const root = new URL("..", import.meta.url);

for (const line of readFileSync(new URL(".env.local", root), "utf8").split("\n")) {
  const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
  if (m) process.env[m[1]] ??= m[2].trim();
}

const FILES = [
  "db/schema/00_init.sql",
  "db/schema/01_content.sql",
  "db/schema/02_users.sql",
  "db/schema/03_progress.sql",
  "db/schema/04_views.sql",
  "db/schema/05_procedures.sql",
  "db/schema/06_ops.sql",
  "db/seed/01_lookups.sql",
  "db/seed/02_demo_course.sql",
  "db/seed/03_more_courses.sql",
];

/**
 * Tách một file .sql thành từng câu lệnh.
 *
 * Không thể chỉ split theo dấu ";" vì ba lý do:
 *   - chuỗi trong COMMENT '...' có thể chứa dấu chấm phẩy
 *   - khối /* ... *\/ trong 06_ops.sql chứa cả câu lệnh bị comment lại
 *   - stored procedure dùng DELIMITER $$ (lệnh của mysql CLI, không phải của server)
 * Nên phải quét từng ký tự, bỏ qua comment và tôn trọng chuỗi trích dẫn.
 */
function splitSql(sql) {
  const statements = [];
  let stmt = "";
  let delimiter = ";";
  let i = 0;

  while (i < sql.length) {
    const two = sql.slice(i, i + 2);
    const atLineStart = i === 0 || sql[i - 1] === "\n";

    if (two === "/*") {
      const end = sql.indexOf("*/", i + 2);
      i = end === -1 ? sql.length : end + 2;
      continue;
    }

    if (two === "--" && (atLineStart || /\s/.test(sql[i + 2] ?? "\n"))) {
      const end = sql.indexOf("\n", i);
      i = end === -1 ? sql.length : end + 1;
      continue;
    }

    // Chuỗi và tên có dấu trích dẫn: nuốt nguyên khối, không diễn giải bên trong
    if (sql[i] === "'" || sql[i] === '"' || sql[i] === "`") {
      const quote = sql[i];
      let j = i + 1;
      while (j < sql.length) {
        if (sql[j] === "\\") {
          j += 2;
          continue;
        }
        if (sql[j] === quote) {
          if (sql[j + 1] === quote) {
            j += 2; // '' là cách escape dấu nháy trong SQL
            continue;
          }
          break;
        }
        j++;
      }
      stmt += sql.slice(i, j + 1);
      i = j + 1;
      continue;
    }

    if (atLineStart && /^delimiter\s/i.test(sql.slice(i, i + 10))) {
      const end = sql.indexOf("\n", i);
      const line = sql.slice(i, end === -1 ? sql.length : end).trim();
      if (stmt.trim()) statements.push(stmt.trim());
      stmt = "";
      delimiter = line.split(/\s+/)[1];
      i = end === -1 ? sql.length : end + 1;
      continue;
    }

    if (sql.startsWith(delimiter, i)) {
      if (stmt.trim()) statements.push(stmt.trim());
      stmt = "";
      i += delimiter.length;
      continue;
    }

    stmt += sql[i];
    i++;
  }

  if (stmt.trim()) statements.push(stmt.trim());
  return statements;
}

/**
 * Ma loi MySQL nghia la "thu nay da co roi" — chay lai db:setup tren mot
 * database dang ton tai thi bo qua, dung cham vao du lieu dang co.
 *
 * KHONG dung cach bat tat ca loi: mot cau lenh sai cu phap hay sai ten cot
 * phai dung lai ngay va bao ra, khong duoc am tham di tiep de roi database
 * thieu mot nua so bang ma khong ai biet.
 *
 * Cac file seed tu lo phan cua minh bang ON DUPLICATE KEY UPDATE nen khong
 * can co trong danh sach nay.
 */
const ALREADY_EXISTS = new Set([
  1007, // ER_DB_CREATE_EXISTS      database da co
  1050, // ER_TABLE_EXISTS_ERROR    bang hoac view da co
  1060, // ER_DUP_FIELDNAME         cot da co
  1061, // ER_DUP_KEYNAME           chi muc da co
  1304, // ER_SP_ALREADY_EXISTS     thu tuc da co
  1826, // ER_FK_DUP_NAME           khoa ngoai da co
]);

async function main() {
  const reset = process.argv.includes("--reset");
  const database = process.env.DB_NAME ?? "hoctienganh";

  // Kết nối KHÔNG chọn database — vì database có thể chưa tồn tại
  const conn = await createConnection({
    host: process.env.DB_HOST ?? "127.0.0.1",
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER ?? "root",
    password: process.env.DB_PASSWORD ?? "",
    charset: "utf8mb4_0900_ai_ci",
    multipleStatements: false,
  });

  if (reset) {
    console.log(`Xoa database \`${database}\`…`);
    await conn.query(`DROP DATABASE IF EXISTS \`${database}\``);
  }

  for (const file of FILES) {
    const full = path.join(new URL(root).pathname.replace(/^\/([A-Za-z]:)/, "$1"), file);
    const sql = readFileSync(full, "utf8");
    const statements = splitSql(sql);
    let skipped = 0;

    for (const statement of statements) {
      try {
        await conn.query(statement);
      } catch (error) {
        if (ALREADY_EXISTS.has(error.errno)) {
          skipped++;
          continue;
        }
        console.error(`\nLoi trong ${file}:\n${statement.slice(0, 200)}\n`);
        throw error;
      }
    }

    const note = skipped > 0 ? `, bo qua ${skipped} thu da co` : "";
    console.log(`  ok  ${file}  (${statements.length} cau lenh${note})`);
  }

  await conn.query(`USE \`${database}\``);
  const [[counts]] = await conn.query(`
    SELECT (SELECT COUNT(*) FROM information_schema.tables
             WHERE table_schema = ? AND table_type = 'BASE TABLE') AS bang,
           (SELECT COUNT(*) FROM information_schema.views
             WHERE table_schema = ?) AS views,
           (SELECT COUNT(*) FROM information_schema.routines
             WHERE routine_schema = ?) AS thu_tuc,
           (SELECT COUNT(*) FROM exercises) AS cau_hoi`,
    [database, database, database],
  );

  console.log(
    `\nXong: ${counts.bang} bang, ${counts.views} view, ${counts.thu_tuc} thu tuc, ${counts.cau_hoi} cau hoi mau.`,
  );
  await conn.end();
}

main().catch((error) => {
  console.error("\nDung database that bai:", error.message);
  process.exit(1);
});
