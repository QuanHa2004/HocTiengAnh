package com.example.backend.support;

import java.time.Instant;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.testcontainers.mysql.MySQLContainer;

/**
 * MySQL 8 thật trong Docker, khởi động với database TRỐNG. Schema và dữ liệu mẫu
 * do Flyway dựng từ db/migration khi Spring context khởi động — đúng con đường
 * mà bản chạy thật đi qua, nên mọi migration đều được kiểm ở mỗi lần chạy test.
 *
 * Spring cache context giữa các lớp test dùng cùng cấu hình, nên cả bộ test chỉ
 * khởi động container (và chạy migration) một lần.
 */
@TestConfiguration(proxyBeanMethods = false)
public class MySqlTestConfig {

	/** Mốc mặc định: 10:00 sáng 10/09/2026 giờ Việt Nam. */
	public static final Instant DEFAULT_NOW = Instant.parse("2026-09-10T03:00:00Z");

	@Bean
	@ServiceConnection
	MySQLContainer mysql() {
		return new MySQLContainer("mysql:8.0")
				.withDatabaseName("hoctienganh")
				// Giống application.yaml: phiên MySQL chạy ở UTC
				.withUrlParam("connectionTimeZone", "UTC")
				.withUrlParam("forceConnectionTimeZoneToSession", "true")
				.withUrlParam("characterEncoding", "UTF-8")
				.withCommand("--character-set-server=utf8mb4", "--collation-server=utf8mb4_0900_ai_ci");
	}

	@Bean
	@Primary
	MutableClock testClock() {
		return new MutableClock(DEFAULT_NOW);
	}
}
