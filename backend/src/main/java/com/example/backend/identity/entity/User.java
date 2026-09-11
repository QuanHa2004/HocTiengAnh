package com.example.backend.identity.entity;

import com.example.backend.identity.UserRole;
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
 * Tài khoản — dữ liệu định danh, ĐỌC nhiều GHI cực hiếm.
 *
 * Tim/XP/streak cố ý nằm ở bảng user_stats riêng (module học tập): nếu gộp vào
 * đây, mỗi lần trừ một tim sẽ ghi lại cả hàng chứa email + password_hash và
 * tranh khoá với luồng đăng nhập đang đọc chính hàng đó.
 */
@Entity
@Table(name = "users")
@Getter
@Setter
@NoArgsConstructor
public class User {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	/** ULID dùng trên URL, không lộ số lượng người dùng. */
	@Column(name = "public_id", nullable = false, length = 26)
	private String publicId;

	@Column(nullable = false)
	private String email;

	@Column(name = "email_verified_at")
	private Instant emailVerifiedAt;

	@Column(name = "password_hash")
	private String passwordHash;

	@Column(nullable = false, length = 32)
	private String username;

	@Column(name = "display_name", length = 64)
	private String displayName;

	@Column(name = "avatar_url", length = 512)
	private String avatarUrl;

	/** Bắt buộc: dùng để tính "hôm nay" khi chấm streak. */
	@Column(nullable = false, length = 64)
	private String timezone = "Asia/Ho_Chi_Minh";

	@Column(nullable = false, length = 10)
	private String locale = "vi";

	@Column(nullable = false)
	private UserRole role = UserRole.LEARNER;

	@Column(nullable = false)
	private UserStatus status = UserStatus.ACTIVE;

	/** Khoá học đang mở. Chỉ giữ id — khoá học thuộc module nội dung. */
	@Column(name = "current_course_id")
	private Integer currentCourseId;

	@Column(name = "created_at", insertable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at", insertable = false, updatable = false)
	private Instant updatedAt;

	@Column(name = "last_active_at")
	private Instant lastActiveAt;

	@Column(name = "deleted_at")
	private Instant deletedAt;
}
