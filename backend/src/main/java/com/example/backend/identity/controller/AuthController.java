package com.example.backend.identity.controller;

import com.example.backend.identity.CurrentUser;
import com.example.backend.identity.dto.LoginRequest;
import com.example.backend.identity.dto.RegisterRequest;
import com.example.backend.identity.dto.UserEnvelope;
import com.example.backend.identity.mapper.UserMapper;
import com.example.backend.identity.service.AuthService;
import com.example.backend.identity.service.AuthService.AuthResult;
import com.example.backend.identity.service.ClientInfo;
import com.example.backend.identity.service.SessionCookies;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.time.Clock;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

	private final AuthService authService;
	private final SessionCookies cookies;
	private final UserMapper userMapper;
	private final Clock clock;

	/** POST /api/auth/register — tạo tài khoản và đăng nhập luôn. */
	@PostMapping("/register")
	ResponseEntity<UserEnvelope> register(@Valid @RequestBody RegisterRequest input, HttpServletRequest request) {
		return withSession(HttpStatus.CREATED, authService.register(input, ClientInfo.from(request)));
	}

	/** POST /api/auth/login — đăng nhập bằng email hoặc tên đăng nhập. */
	@PostMapping("/login")
	ResponseEntity<UserEnvelope> login(@Valid @RequestBody LoginRequest input, HttpServletRequest request) {
		return withSession(HttpStatus.OK, authService.login(input, ClientInfo.from(request)));
	}

	/** POST /api/auth/logout — xoá phiên ở cả cookie lẫn database. */
	@PostMapping("/logout")
	ResponseEntity<Map<String, Boolean>> logout(HttpServletRequest request) {
		authService.logout(SessionCookies.read(request));
		return ResponseEntity.ok()
				.header(HttpHeaders.SET_COOKIE, cookies.clear().toString())
				.body(Map.of("success", true));
	}

	/**
	 * GET /api/auth/me — ai đang đăng nhập. Trả 200 với user = null thay vì 401,
	 * để client kiểm tra trạng thái đăng nhập mà không phải bắt lỗi.
	 */
	@GetMapping("/me")
	UserEnvelope me(@AuthenticationPrincipal CurrentUser user) {
		return new UserEnvelope(user == null ? null : userMapper.toDto(user));
	}

	private ResponseEntity<UserEnvelope> withSession(HttpStatus status, AuthResult result) {
		var cookie = cookies.issue(result.session().token(), result.session().expiresAt(), clock.instant());
		return ResponseEntity.status(status)
				.header(HttpHeaders.SET_COOKIE, cookie.toString())
				.body(new UserEnvelope(result.user()));
	}
}
