/**
 * Chuan bi database TRONG cho backend.
 *
 *   npm run db:setup          tao database neu chua co (khong dung toi du lieu dang co)
 *   npm run db:reset          XOA database roi tao lai rong
 *
 * Bang, view, thu tuc va du lieu mau KHONG con do script nay tao: backend chay
 * Flyway luc khoi dong, ap cac file trong db/migration chua tung chay va ghi lai
 * vao bang flyway_schema_history. Neu script nay cung tu chay file SQL, database
 * se co bang ma khong co lich su Flyway — hai ben giam chan nhau.
 *
 * Backend cung tu tao database neu chua co (createDatabaseIfNotExist trong
 * application.yaml), nen db:setup chi can khi muon tao truoc voi dung bang ma,
 * con db:reset dung de lam lai tu dau.
 */
import { createConnection } from "mysql2/promise";
import { readFileSync } from "node:fs";

const root = new URL("..", import.meta.url);

for (const line of readFileSync(new URL(".env.local", root), "utf8").split("\n")) {
  const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
  if (m) process.env[m[1]] ??= m[2].trim();
}

async function main() {
  const reset = process.argv.includes("--reset");
  const database = process.env.DB_NAME ?? "hoctienganh";
  if (!/^[A-Za-z0-9_]+$/.test(database)) {
    throw new Error(`DB_NAME khong hop le: "${database}"`);
  }

  // Kết nối KHÔNG chọn database — vì database có thể chưa tồn tại
  const conn = await createConnection({
    host: process.env.DB_HOST ?? "127.0.0.1",
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER ?? "root",
    password: process.env.DB_PASSWORD ?? "",
    charset: "utf8mb4_0900_ai_ci",
  });

  if (reset) {
    console.log(`Xoa database \`${database}\`…`);
    await conn.query(`DROP DATABASE IF EXISTS \`${database}\``);
  }

  await conn.query(
    `CREATE DATABASE IF NOT EXISTS \`${database}\` DEFAULT CHARACTER SET utf8mb4 DEFAULT COLLATE utf8mb4_0900_ai_ci`,
  );

  const [[{ tables }]] = await conn.query(
    `SELECT COUNT(*) AS tables FROM information_schema.tables WHERE table_schema = ?`,
    [database],
  );
  await conn.end();

  if (tables === 0) {
    console.log(`Database \`${database}\` da san sang (dang trong).`);
    console.log("\nChay backend de Flyway dung bang va du lieu mau:");
  } else {
    console.log(`Database \`${database}\` da co ${tables} bang — giu nguyen.`);
    console.log("\nChay backend: Flyway chi ap nhung migration moi chua chay:");
  }
  console.log("  cd backend && ./mvnw spring-boot:run");
  console.log("\nTai khoan quan tri: dat ADMIN_PASSWORD trong .env.local (backend tu tao),");
  console.log("hoac sau khi backend chay xong lan dau: npm run seed:admin (admin / 123456).");
}

main().catch((error) => {
  console.error("\nChuan bi database that bai:", error.message);
  process.exit(1);
});
