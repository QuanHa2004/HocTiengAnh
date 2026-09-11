package com.example.backend.identity.service;

import com.example.backend.identity.configuration.AuthProperties;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Duration;
import java.time.Instant;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

/** Ghi/đọc cookie phiên {@code ht_session}. */
@Component
@RequiredArgsConstructor
public class SessionCookies {

	public static final String NAME = "ht_session";

	private final AuthProperties properties;

	/**
	 * HttpOnly: JavaScript của trang không đọc được — một lỗ XSS cũng không lấy
	 * được token. SameSite=Lax: trình duyệt không gửi cookie kèm POST từ trang khác.
	 */
	public ResponseCookie issue(String token, Instant expiresAt, Instant now) {
		return base(token).maxAge(Duration.between(now, expiresAt)).build();
	}

	public ResponseCookie clear() {
		return base("").maxAge(0).build();
	}

	private ResponseCookie.ResponseCookieBuilder base(String value) {
		return ResponseCookie.from(NAME, value)
				.httpOnly(true)
				.sameSite("Lax")
				.secure(properties.secureCookie())
				.path("/");
	}

	public static String read(HttpServletRequest request) {
		Cookie[] cookies = request.getCookies();
		if (cookies == null) {
			return null;
		}
		for (Cookie cookie : cookies) {
			if (NAME.equals(cookie.getName()) && !cookie.getValue().isBlank()) {
				return cookie.getValue();
			}
		}
		return null;
	}
}
