package com.example.backend.identity.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Phiên đăng nhập. Cookie chứa token gốc, bảng này chỉ lưu SHA-256 của nó — ai
 * đọc được bảng cũng không mạo danh được ai, cùng cách nghĩ với mật khẩu.
 */
@Entity
@Table(name = "auth_sessions")
@Getter
@Setter
@NoArgsConstructor
public class AuthSession {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	/** SHA-256 hex của token — đúng 64 ký tự. */
	@Column(name = "session_token", nullable = false, length = 64)
	private String sessionToken;

	@Column(name = "user_id", nullable = false)
	private Long userId;

	@Column(name = "expires_at", nullable = false)
	private Instant expiresAt;

	/** IPv4 dạng nhị phân 4 byte thay vì chuỗi. */
	@Column(name = "ip_address", length = 16)
	private byte[] ipAddress;

	@Column(name = "user_agent")
	private String userAgent;

	@Column(name = "created_at", insertable = false, updatable = false)
	private Instant createdAt;
}
