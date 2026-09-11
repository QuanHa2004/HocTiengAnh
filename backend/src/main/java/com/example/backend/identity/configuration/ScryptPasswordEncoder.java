package com.example.backend.identity.configuration;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.text.Normalizer;
import java.util.Base64;
import org.bouncycastle.crypto.generators.SCrypt;
import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * Băm mật khẩu bằng scrypt, định dạng {@code scrypt$N$r$p$salt$hash}.
 *
 * Giữ ĐÚNG định dạng và tham số của bản Node.js cũ (crypto.scryptSync) nên mọi
 * tài khoản đã đăng ký — kể cả admin/123456 do scripts/seed-admin.mjs tạo — vẫn
 * đăng nhập được sau khi chuyển sang Spring Boot. SCryptPasswordEncoder có sẵn
 * của Spring Security dùng định dạng khác nên không đọc được các mã băm này.
 *
 * Tham số mức "interactive" theo OWASP: N=2^15, r=8, p=1. Mật khẩu được chuẩn
 * hoá NFKC trước khi băm, để cùng một chữ có dấu gõ từ hai bàn phím khác nhau
 * vẫn cho ra cùng một chuỗi byte.
 */
public class ScryptPasswordEncoder implements PasswordEncoder {

	private static final int N = 32768;
	private static final int R = 8;
	private static final int P = 1;
	private static final int KEY_LENGTH = 64;
	private static final int SALT_LENGTH = 16;

	private final SecureRandom random = new SecureRandom();

	@Override
	public String encode(CharSequence rawPassword) {
		byte[] salt = new byte[SALT_LENGTH];
		random.nextBytes(salt);
		byte[] hash = SCrypt.generate(bytes(rawPassword), salt, N, R, P, KEY_LENGTH);
		Base64.Encoder b64 = Base64.getEncoder();
		return "scrypt$" + N + "$" + R + "$" + P + "$" + b64.encodeToString(salt) + "$" + b64.encodeToString(hash);
	}

	@Override
	public boolean matches(CharSequence rawPassword, String encodedPassword) {
		if (rawPassword == null || encodedPassword == null) {
			return false;
		}
		String[] parts = encodedPassword.split("\\$");
		if (parts.length != 6 || !"scrypt".equals(parts[0])) {
			return false;
		}
		try {
			int n = Integer.parseInt(parts[1]);
			int r = Integer.parseInt(parts[2]);
			int p = Integer.parseInt(parts[3]);
			byte[] salt = Base64.getDecoder().decode(parts[4]);
			byte[] expected = Base64.getDecoder().decode(parts[5]);
			byte[] actual = SCrypt.generate(bytes(rawPassword), salt, n, r, p, expected.length);
			// So sánh thời gian hằng: không để lộ "đúng được bao nhiêu byte đầu".
			return MessageDigest.isEqual(actual, expected);
		} catch (IllegalArgumentException exception) {
			return false;
		}
	}

	private static byte[] bytes(CharSequence raw) {
		return Normalizer.normalize(raw, Normalizer.Form.NFKC).getBytes(StandardCharsets.UTF_8);
	}
}
