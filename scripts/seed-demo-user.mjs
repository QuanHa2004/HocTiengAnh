/**
 * Tao tai khoan dung thu: demo / demo12345
 *
 *   npm run dev          (o mot cua so khac)
 *   npm run seed:demo
 *
 * Goi thang API /api/auth/register cua app thay vi INSERT vao MySQL, de khong
 * phai nhan ban logic bam mat khau scrypt o hai noi.
 */
const BASE = process.argv[2] ?? "http://localhost:3000";

const account = {
  email: "demo@hoctienganh.vn",
  username: "demo",
  password: "demo12345",
  displayName: "Bạn Học Thử",
  timezone: "Asia/Ho_Chi_Minh",
  courseId: 1,
};

const res = await fetch(`${BASE}/api/auth/register`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(account),
}).catch(() => null);

if (!res) {
  console.error(`Khong ket noi duoc ${BASE}. Hay chay "npm run dev" truoc.`);
  process.exit(1);
}

if (res.status === 201) {
  console.log(`Da tao tai khoan: ${account.username} / ${account.password}`);
} else if (res.status === 409) {
  console.log(`Tai khoan da ton tai: ${account.username} / ${account.password}`);
} else {
  console.error("That bai:", res.status, await res.text());
  process.exit(1);
}
