package com.example.backend.support;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.List;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.testcontainers.mysql.MySQLContainer;
import org.testcontainers.utility.MountableFile;

/**
 * MySQL 8 thật trong Docker, dựng từ CHÍNH các file db/schema + db/seed — không
 * có schema thứ hai dành riêng cho test để rồi lệch với bản thật.
 *
 * File được chép vào /docker-entrypoint-initdb.d nên do client `mysql` của image
 * chạy: hiểu DELIMITER (procedure, event) mà ScriptUtils của Spring thì không.
 *
 * Spring cache context giữa các lớp test dùng cùng cấu hình, nên cả bộ test chỉ
 * khởi động container một lần.
 */
@TestConfiguration(proxyBeanMethods = false)
public class MySqlTestConfig {

	/** Mốc mặc định: 10:00 sáng 10/09/2026 giờ Việt Nam. */
	public static final Instant DEFAULT_NOW = Instant.parse("2026-09-10T03:00:00Z");

	private static final Path DB_DIR = Path.of("..", "db");

	private static final List<String> SCRIPTS = List.of(
			"schema/00_init.sql",
			"schema/01_content.sql",
			"schema/02_users.sql",
			"schema/03_progress.sql",
			"schema/04_views.sql",
			"schema/05_procedures.sql",
			"schema/06_ops.sql",
			"seed/01_lookups.sql",
			"seed/02_demo_course.sql",
			"seed/03_more_courses.sql");

	@Bean
	@ServiceConnection
	MySQLContainer mysql() {
		MySQLContainer container = new MySQLContainer("mysql:8.0")
				.withDatabaseName("hoctienganh")
				// Giống application.yml: phiên MySQL chạy ở UTC
				.withUrlParam("connectionTimeZone", "UTC")
				.withUrlParam("forceConnectionTimeZoneToSession", "true")
				.withUrlParam("characterEncoding", "UTF-8")
				.withCommand("--character-set-server=utf8mb4", "--collation-server=utf8mb4_0900_ai_ci");

		for (int i = 0; i < SCRIPTS.size(); i++) {
			Path script = DB_DIR.resolve(SCRIPTS.get(i));
			if (!Files.exists(script)) {
				throw new IllegalStateException("Khong thay " + script.toAbsolutePath() + " — chay test tu thu muc backend/");
			}
			// Tiền tố số giữ đúng thứ tự: entrypoint chạy file theo thứ tự tên
			String target = "/docker-entrypoint-initdb.d/%02d_%s".formatted(i, script.getFileName());
			container.withCopyFileToContainer(MountableFile.forHostPath(script), target);
		}
		return container;
	}

	@Bean
	@Primary
	MutableClock testClock() {
		return new MutableClock(DEFAULT_NOW);
	}
}
