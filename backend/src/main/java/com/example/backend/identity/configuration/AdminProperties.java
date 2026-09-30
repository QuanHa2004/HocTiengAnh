package com.example.backend.identity.configuration;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Tài khoản quản trị lấy từ biến môi trường (ADMIN_USERNAME, ADMIN_EMAIL,
 * ADMIN_PASSWORD).
 *
 * @param username tên đăng nhập, mặc định "admin"
 * @param email    để trống thì dùng {@code <username>@hoctienganh.local}
 * @param password để trống = không tạo tài khoản quản trị nào
 */
@ConfigurationProperties("app.admin")
public record AdminProperties(String username, String email, String password) {

	public AdminProperties {
		username = username == null || username.isBlank() ? "admin" : username.trim();
		email = email == null || email.isBlank() ? username + "@hoctienganh.local" : email.trim();
		password = password == null ? "" : password;
	}

	public boolean enabled() {
		return !password.isBlank();
	}
}
