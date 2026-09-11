package com.example.backend;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.security.autoconfigure.UserDetailsServiceAutoConfiguration;

/**
 * Điểm vào. Mỗi package con trực tiếp (identity, content, learning, media,
 * shared) là một application module của Spring Modulith — xem ModularityTests.
 *
 * UserDetailsServiceAutoConfiguration bị tắt: xác thực đi qua cookie phiên của
 * module identity, không dùng tài khoản "user" với mật khẩu sinh ngẫu nhiên mà
 * Spring Boot tạo sẵn.
 */
@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
public class BackendApplication {

	public static void main(String[] args) {
		SpringApplication.run(BackendApplication.class, args);
	}

}
