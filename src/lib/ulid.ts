import { randomBytes } from "node:crypto";

// Crockford base32: bỏ I, L, O, U để tránh đọc nhầm.
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/**
 * Sinh ULID 26 ký tự cho cột users.public_id.
 *
 * 10 ký tự đầu mã hoá timestamp (48 bit) nên ULID sắp xếp được theo thời gian
 * tạo; 16 ký tự sau là ngẫu nhiên (80 bit). Dùng ULID trên URL thay vì id tự
 * tăng để không lộ số lượng người dùng và không cho phép dò tài khoản bằng cách
 * đếm lên.
 */
export function ulid(now: number = Date.now()): string {
  let time = "";
  let t = now;
  for (let i = 0; i < 10; i++) {
    time = ALPHABET[t % 32] + time;
    t = Math.floor(t / 32);
  }

  const bytes = randomBytes(16);
  let random = "";
  for (let i = 0; i < 16; i++) {
    random += ALPHABET[bytes[i] % 32];
  }

  return time + random;
}
