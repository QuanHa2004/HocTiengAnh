package com.example.backend.identity.configuration;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * @param sessionTtlDays số ngày một phiên đăng nhập còn hiệu lực
 * @param secureCookie   bật cờ Secure cho cookie phiên — BẮT BUỘC khi chạy HTTPS thật
 */
@ConfigurationProperties("app.auth")
public record AuthProperties(int sessionTtlDays, boolean secureCookie) {

	public AuthProperties {
		if (sessionTtlDays <= 0) {
			sessionTtlDays = 30;
		}
	}
}
