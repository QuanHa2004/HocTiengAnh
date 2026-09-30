package com.example.backend.identity.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.example.backend.identity.dto.LoginRequest;
import com.example.backend.identity.service.AdminAccountService.Outcome;
import com.example.backend.shared.exception.ApiException;
import com.example.backend.support.MySqlTestConfig;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

/** Tài khoản quản trị tạo từ biến môi trường lúc khởi động. */
@SpringBootTest
@Import(MySqlTestConfig.class)
class AdminAccountServiceIntegrationTest {

	private static final ClientInfo CLIENT = new ClientInfo("127.0.0.1", "integration-test");

	@Autowired
	AdminAccountService accounts;
	@Autowired
	AuthService auth;
	@Autowired
	JdbcTemplate jdbc;

	private static String uniqueName() {
		return "boss_" + System.nanoTime() % 1_000_000_000L;
	}

	@Test
	@DisplayName("Tạo tài khoản quản trị: đăng nhập được, vai trò admin, đủ hàng user_stats và user_settings")
	void createsAdminThatCanLogIn() {
		String username = uniqueName();

		assertThat(accounts.ensureAdmin(username, username + "@example.com", "mat-khau-dai-1")).isEqualTo(Outcome.CREATED);

		assertThat(auth.login(new LoginRequest(username, "mat-khau-dai-1"), CLIENT).user()).isNotNull();
		Map<String, Object> row = jdbc.queryForMap("SELECT id, role, status FROM users WHERE username = ?", username);
		assertThat(row.get("role")).isEqualTo("admin");
		assertThat(row.get("status")).isEqualTo("active");
		// Thiếu user_stats thì đăng nhập được mà không có tim — phải có ngay từ đầu
		assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM user_stats WHERE user_id = ?", Integer.class,
				row.get("id"))).isEqualTo(1);
		assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM user_settings WHERE user_id = ?", Integer.class,
				row.get("id"))).isEqualTo(1);
	}

	@Test
	@DisplayName("Chạy lại với cùng giá trị không đổi gì; đổi mật khẩu thì mật khẩu cũ hết dùng được và phiên cũ bị thu hồi")
	void rerunIsIdempotentAndRotatesPassword() {
		String username = uniqueName();
		String email = username + "@example.com";
		accounts.ensureAdmin(username, email, "mat-khau-cu-1");
		auth.login(new LoginRequest(username, "mat-khau-cu-1"), CLIENT);

		assertThat(accounts.ensureAdmin(username, email, "mat-khau-cu-1")).isEqualTo(Outcome.UNCHANGED);
		assertThat(sessionCount(username)).isEqualTo(1);

		assertThat(accounts.ensureAdmin(username, email, "mat-khau-moi-2")).isEqualTo(Outcome.UPDATED);

		assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM users WHERE username = ?", Integer.class, username))
				.isEqualTo(1);
		assertThat(sessionCount(username)).isZero();
		assertThatThrownBy(() -> auth.login(new LoginRequest(username, "mat-khau-cu-1"), CLIENT))
				.isInstanceOf(ApiException.class);
		assertThat(auth.login(new LoginRequest(username, "mat-khau-moi-2"), CLIENT).user()).isNotNull();
	}

	@Test
	@DisplayName("Tài khoản học viên trùng tên được nâng lên quản trị")
	void promotesExistingLearner() {
		String username = uniqueName();
		String email = username + "@example.com";
		accounts.ensureAdmin(username, email, "mat-khau-dai-1");
		jdbc.update("UPDATE users SET role = 'learner', status = 'suspended' WHERE username = ?", username);

		assertThat(accounts.ensureAdmin(username, email, "mat-khau-dai-1")).isEqualTo(Outcome.UPDATED);

		Map<String, Object> row = jdbc.queryForMap("SELECT role, status FROM users WHERE username = ?", username);
		assertThat(row.get("role")).isEqualTo("admin");
		assertThat(row.get("status")).isEqualTo("active");
	}

	@Test
	@DisplayName("Mật khẩu dưới 8 ký tự bị từ chối — không có lối tắt kiểu 123456")
	void rejectsWeakPassword() {
		String username = uniqueName();

		assertThatThrownBy(() -> accounts.ensureAdmin(username, username + "@example.com", "123456"))
				.isInstanceOf(IllegalStateException.class).hasMessageContaining("ADMIN_PASSWORD");
		assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM users WHERE username = ?", Integer.class, username))
				.isZero();
	}

	private int sessionCount(String username) {
		return jdbc.queryForObject("""
				SELECT COUNT(*) FROM auth_sessions s JOIN users u ON u.id = s.user_id
				 WHERE u.username = ?""", Integer.class, username);
	}
}
