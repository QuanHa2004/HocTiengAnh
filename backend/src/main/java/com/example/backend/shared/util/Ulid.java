package com.example.backend.shared.util;

import java.security.SecureRandom;

/**
 * Sinh ULID 26 ký tự cho cột users.public_id.
 *
 * 10 ký tự đầu mã hoá timestamp (48 bit) nên ULID sắp xếp được theo thời gian
 * tạo; 16 ký tự sau là ngẫu nhiên. Dùng ULID trên URL thay vì id tự tăng để không
 * lộ số lượng người dùng và không cho dò tài khoản bằng cách đếm lên.
 */
public final class Ulid {

	// Crockford base32: bỏ I, L, O, U để tránh đọc nhầm.
	private static final char[] ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ".toCharArray();
	private static final SecureRandom RANDOM = new SecureRandom();

	private Ulid() {
	}

	public static String generate(long epochMillis) {
		char[] out = new char[26];
		long time = epochMillis;
		for (int i = 9; i >= 0; i--) {
			out[i] = ALPHABET[(int) (time % 32)];
			time /= 32;
		}
		byte[] bytes = new byte[16];
		RANDOM.nextBytes(bytes);
		for (int i = 0; i < 16; i++) {
			out[10 + i] = ALPHABET[(bytes[i] & 0xff) % 32];
		}
		return new String(out);
	}
}
