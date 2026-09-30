package com.example.backend.identity.service;

import com.example.backend.identity.UserRegistered;
import com.example.backend.identity.UserRole;
import com.example.backend.identity.entity.User;
import com.example.backend.identity.entity.UserSettings;
import com.example.backend.identity.entity.UserStatus;
import com.example.backend.identity.repository.AuthSessionRepository;
import com.example.backend.identity.repository.UserRepository;
import com.example.backend.identity.repository.UserSettingsRepository;
import com.example.backend.shared.util.Ulid;
import java.time.Clock;
import java.util.Optional;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Tạo hoặc đồng bộ tài khoản quản trị từ cấu hình.
 *
 * Biến môi trường là NGUỒN SỰ THẬT: đổi ADMIN_PASSWORD rồi khởi động lại là mật
 * khẩu đổi theo, và mọi phiên đang đăng nhập của tài khoản đó bị thu hồi. Chạy
 * lại bao nhiêu lần với cùng giá trị cũng không đổi gì.
 */
@Service
@RequiredArgsConstructor
public class AdminAccountService {

	public enum Outcome {
		CREATED, UPDATED, UNCHANGED
	}

	/** Cùng quy tắc với RegisterRequest — không có lối tắt mật khẩu yếu cho quản trị viên. */
	private static final Pattern USERNAME = Pattern.compile("^[a-zA-Z0-9_.]{3,32}$");
	private static final int MIN_PASSWORD = 8;
	private static final int MAX_PASSWORD = 128;

	private final UserRepository users;
	private final UserSettingsRepository settings;
	private final AuthSessionRepository authSessions;
	private final PasswordEncoder passwordEncoder;
	private final ApplicationEventPublisher events;
	private final Clock clock;

	@Transactional
	public Outcome ensureAdmin(String username, String email, String password) {
		if (!USERNAME.matcher(username).matches()) {
			throw new IllegalStateException("ADMIN_USERNAME chi gom chu, so, dau gach duoi, dau cham; dai 3-32 ky tu");
		}
		if (password.length() < MIN_PASSWORD || password.length() > MAX_PASSWORD) {
			throw new IllegalStateException(
					"ADMIN_PASSWORD phai dai tu " + MIN_PASSWORD + " den " + MAX_PASSWORD + " ky tu");
		}

		Optional<User> found = users.findFirstByEmailOrUsername(email, username);
		if (found.isEmpty()) {
			User user = new User();
			user.setPublicId(Ulid.generate(clock.millis()));
			user.setEmail(email);
			user.setUsername(username);
			user.setDisplayName("Quản trị viên");
			user.setPasswordHash(passwordEncoder.encode(password));
			user.setRole(UserRole.ADMIN);
			users.save(user);
			settings.save(new UserSettings(user.getId()));
			// Người nghe (module học tập) tạo hàng user_stats trong cùng transaction,
			// y như lúc đăng ký thường. Chưa chọn khoá học nào.
			events.publishEvent(new UserRegistered(user.getId(), null));
			return Outcome.CREATED;
		}

		User user = found.get();
		boolean changed = false;
		if (user.getPasswordHash() == null || !passwordEncoder.matches(password, user.getPasswordHash())) {
			user.setPasswordHash(passwordEncoder.encode(password));
			// Mật khẩu cũ có thể đã lộ: phiên đăng nhập bằng nó không được sống tiếp.
			authSessions.deleteByUserId(user.getId());
			changed = true;
		}
		if (user.getRole() != UserRole.ADMIN) {
			user.setRole(UserRole.ADMIN);
			changed = true;
		}
		if (user.getStatus() != UserStatus.ACTIVE || user.getDeletedAt() != null) {
			user.setStatus(UserStatus.ACTIVE);
			user.setDeletedAt(null);
			changed = true;
		}
		return changed ? Outcome.UPDATED : Outcome.UNCHANGED;
	}
}
