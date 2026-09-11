package com.example.backend.identity.service;

import com.example.backend.identity.CurrentUser;
import com.example.backend.identity.configuration.AuthProperties;
import com.example.backend.identity.entity.AuthSession;
import com.example.backend.identity.entity.UserStatus;
import com.example.backend.identity.mapper.UserMapper;
import com.example.backend.identity.repository.AuthSessionRepository;
import com.example.backend.identity.repository.UserRepository;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Phát, tra và thu hồi phiên đăng nhập.
 *
 * Token là 32 byte ngẫu nhiên (base64url) nằm trong cookie; database chỉ giữ
 * SHA-256 của nó. SHA-256 là đủ ở đây — khác mật khẩu, token có 256 bit entropy
 * nên không thể dò ngược bằng từ điển, không cần tới hàm băm chậm như scrypt.
 */
@Service
@RequiredArgsConstructor
public class SessionTokenService {

	public record IssuedSession(String token, Instant expiresAt) {
	}

	private final SecureRandom random = new SecureRandom();
	private final AuthSessionRepository sessions;
	private final UserRepository users;
	private final UserMapper userMapper;
	private final AuthProperties properties;
	private final Clock clock;

	@Transactional
	public IssuedSession issue(long userId, ClientInfo client) {
		byte[] raw = new byte[32];
		random.nextBytes(raw);
		String token = Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
		Instant expiresAt = clock.instant().plus(Duration.ofDays(properties.sessionTtlDays()));

		AuthSession session = new AuthSession();
		session.setSessionToken(hash(token));
		session.setUserId(userId);
		session.setExpiresAt(expiresAt);
		session.setIpAddress(client.ipBytes());
		session.setUserAgent(client.userAgent());
		sessions.save(session);

		return new IssuedSession(token, expiresAt);
	}

	@Transactional(readOnly = true)
	public Optional<CurrentUser> resolve(String token) {
		return users.findBySessionToken(hash(token), clock.instant(), UserStatus.ACTIVE)
				.map(userMapper::toCurrentUser);
	}

	/**
	 * Xoá hàng trong auth_sessions chứ không chỉ xoá cookie: người dùng bấm "đăng
	 * xuất" ở máy công cộng phải vô hiệu hoá được token đã phát ra.
	 */
	@Transactional
	public void revoke(String token) {
		sessions.deleteByTokenHash(hash(token));
	}

	static String hash(String token) {
		try {
			byte[] digest = MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
			return HexFormat.of().formatHex(digest);
		} catch (NoSuchAlgorithmException exception) {
			throw new IllegalStateException(exception);
		}
	}
}
