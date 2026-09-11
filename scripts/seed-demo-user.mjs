/**
 * Tao tai khoan dung thu: demo / demo12345
 *
 *   cd backend && ./mvnw spring-boot:run   (o mot cua so khac)
 *   npm run seed:demo
 *
 * Goi thang API /api/auth/register cua backend thay vi INSERT vao MySQL, de khong
 * phai nhan ban logic bam mat khau scrypt o hai noi.
 */
import { createClient, DEFAULT_BASE } from "./lib/api-client.mjs";

const client = createClient(process.argv[2] ?? DEFAULT_BASE);

const account = {
  email: "demo@hoctienganh.vn",
  username: "demo",
  password: "demo12345",
  displayName: "Bạn Học Thử",
  timezone: "Asia/Ho_Chi_Minh",
  courseId: 1,
};

const res = await client.request("POST", "/api/auth/register", account).catch(() => null);

if (!res) {
  console.error(`Khong ket noi duoc ${client.base}. Hay chay backend truoc (cd backend && ./mvnw spring-boot:run).`);
  process.exit(1);
}

if (res.status === 201) {
  console.log(`Da tao tai khoan: ${account.username} / ${account.password}`);
} else if (res.status === 409) {
  console.log(`Tai khoan da ton tai: ${account.username} / ${account.password}`);
} else {
  console.error("That bai:", res.status, JSON.stringify(res.body));
  process.exit(1);
}
