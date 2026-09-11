package com.example.backend.identity.configuration;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class ScryptPasswordEncoderTest {

	private final ScryptPasswordEncoder encoder = new ScryptPasswordEncoder();

	/**
	 * Mã băm sinh bởi crypto.scryptSync của Node.js (bản cũ, cùng tham số với
	 * scripts/seed-admin.mjs). Test này đỏ nghĩa là tài khoản cũ sẽ không đăng
	 * nhập được nữa.
	 */
	@Test
	void verifiesHashesProducedByTheNodeImplementation() {
		String node = "scrypt$32768$8$1$MDEyMzQ1Njc4OWFiY2RlZg==$"
				+ "IdjtakbYqTMfPZK6eci9M/9elHy+0/RQKj2OBTirtaEZVYOeQvlN5gRV/A+YG1XjNu9/CqG3NOBwckn6BCRU/g==";
		assertThat(encoder.matches("123456", node)).isTrue();
		assertThat(encoder.matches("1234567", node)).isFalse();
	}

	@Test
	void normalizesUnicodeLikeTheNodeImplementation() {
		String node = "scrypt$32768$8$1$MDEyMzQ1Njc4OWFiY2RlZg==$"
				+ "5AKPOdRnI5m+ILvoMHXu99dU1cNtxoZaAUyo4RnyxmEoOjeaDcSncZlNb6JMNRmIA/7mTwVOToSUNhiZdaXQkA==";
		assertThat(encoder.matches("Mật khẩu", node)).isTrue();
	}

	@Test
	void roundTripsAndSaltsEveryHash() {
		String first = encoder.encode("demo12345");
		String second = encoder.encode("demo12345");
		assertThat(first).startsWith("scrypt$32768$8$1$").isNotEqualTo(second);
		assertThat(encoder.matches("demo12345", first)).isTrue();
	}

	@Test
	void rejectsMalformedHashes() {
		assertThat(encoder.matches("x", null)).isFalse();
		assertThat(encoder.matches("x", "bcrypt$abc")).isFalse();
		assertThat(encoder.matches("x", "scrypt$a$b$c$d$e")).isFalse();
	}
}
