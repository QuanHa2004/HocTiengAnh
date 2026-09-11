package com.example.backend.identity.service;

import com.example.backend.identity.UserRegistered;
import com.example.backend.identity.dto.LoginRequest;
import com.example.backend.identity.dto.RegisterRequest;
import com.example.backend.identity.dto.UserDto;
import com.example.backend.identity.entity.User;
import com.example.backend.identity.entity.UserSettings;
import com.example.backend.identity.entity.UserStatus;
import com.example.backend.identity.mapper.UserMapper;
import com.example.backend.identity.repository.UserRepository;
import com.example.backend.identity.repository.UserSettingsRepository;
import com.example.backend.identity.service.SessionTokenService.IssuedSession;
import com.example.backend.shared.exception.ApiException;
import com.example.backend.shared.util.Ulid;
import java.time.Clock;
import java.util.Optional;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

	public record AuthResult(UserDto user, IssuedSession session) {
	}

	private final UserRepository users;
	private final UserSettingsRepository settings;
	private final SessionTokenService sessionTokens;
	private final PasswordEncoder passwordEncoder;
	private final UserMapper userMapper;
	private final ApplicationEventPublisher events;
	private final Clock clock;

	/**
	 * Mã băm của một mật khẩu giả, dùng khi không tìm thấy tài khoản: vẫn chạy
	 * scrypt để thời gian phản hồi của "email không tồn tại" và "sai mật khẩu"
	 * như nhau. Bỏ bước này thì đo thời gian phản hồi là dò được email nào đã
	 * đăng ký.
	 */
	private final String dummyHash;

	public AuthService(UserRepository users, UserSettingsRepository settings, SessionTokenService sessionTokens,
			PasswordEncoder passwordEncoder, UserMapper userMapper, ApplicationEventPublisher events, Clock clock) {
		this.users = users;
		this.settings = settings;
		this.sessionTokens = sessionTokens;
		this.passwordEncoder = passwordEncoder;
		this.userMapper = userMapper;
		this.events = events;
		this.clock = clock;
		this.dummyHash = passwordEncoder.encode("khong-bao-gio-trung-mat-khau-that");
	}

	/**
	 * Tạo tài khoản và đăng nhập luôn.
	 *
	 * users, user_settings và (qua sự kiện UserRegistered, nghe đồng bộ) user_stats
	 * + user_courses nằm trong CÙNG một transaction.
	 */
	@Transactional
	public AuthResult register(RegisterRequest input, ClientInfo client) {
		String timezone = input.timezone() == null ? "Asia/Ho_Chi_Minh" : input.timezone();
		Timezones.require(timezone);

		users.findFirstByEmailOrUsername(input.email(), input.username()).ifPresent(existing -> {
			throw ApiException.conflict(existing.getEmail().equalsIgnoreCase(input.email())
					? "Email da duoc dang ky"
					: "Ten dang nhap da co nguoi dung");
		});

		User user = new User();
		user.setPublicId(Ulid.generate(clock.millis()));
		user.setEmail(input.email());
		user.setPasswordHash(passwordEncoder.encode(input.password()));
		user.setUsername(input.username());
		user.setDisplayName(input.displayName() != null ? input.displayName() : input.username());
		user.setTimezone(timezone);
		users.save(user);

		settings.save(new UserSettings(user.getId()));
		// Người nghe kiểm tra khoá học (404 nếu không tồn tại) rồi ghi danh; chỉ sau
		// đó mới gắn current_course_id, để khoá ngoại không nổ trước lời báo lỗi đúng.
		events.publishEvent(new UserRegistered(user.getId(), input.courseId()));
		user.setCurrentCourseId(input.courseId());

		IssuedSession session = sessionTokens.issue(user.getId(), client);
		return new AuthResult(userMapper.toDto(user), session);
	}

	@Transactional
	public AuthResult login(LoginRequest input, ClientInfo client) {
		Optional<User> found = users.findFirstByEmailOrUsername(input.identifier(), input.identifier());

		boolean valid = found.isPresent()
				? passwordEncoder.matches(input.password(), found.get().getPasswordHash())
				: passwordEncoder.matches(input.password(), dummyHash) && false;

		if (!valid) {
			throw ApiException.unauthorized("Sai tai khoan hoac mat khau");
		}

		User user = found.get();
		if (user.getStatus() != UserStatus.ACTIVE) {
			throw ApiException.forbidden("Tai khoan da bi khoa");
		}

		IssuedSession session = sessionTokens.issue(user.getId(), client);
		return new AuthResult(userMapper.toDto(user), session);
	}

	public void logout(String token) {
		if (token != null) {
			sessionTokens.revoke(token);
		}
	}
}
