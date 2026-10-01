package com.example.backend.shared;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.backend.support.MySqlTestConfig;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

/** Flyway dựng đủ schema + dữ liệu mẫu từ database trống. */
@SpringBootTest
@Import(MySqlTestConfig.class)
class FlywayMigrationIntegrationTest {

	@Autowired
	JdbcTemplate jdbc;

	@Test
	@DisplayName("Mọi migration trong db/migration đều đã chạy thành công, theo đúng thứ tự")
	void allMigrationsApplied() {
		List<String> versions = jdbc.queryForList(
				"SELECT version FROM flyway_schema_history WHERE success = 1 ORDER BY installed_rank", String.class);

		assertThat(versions).containsExactly("1", "2", "3", "4", "5", "6", "7", "8", "9", "10");
		assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM flyway_schema_history WHERE success = 0", Integer.class))
				.isZero();
	}

	@Test
	@DisplayName("Schema đủ 21 bảng, 3 view, 5 thủ tục; dữ liệu mẫu 3 khoá, 220 câu hỏi")
	void schemaAndSeedComplete() {
		// flyway_schema_history không tính — đó là bảng của Flyway, không phải của ứng dụng
		assertThat(jdbc.queryForObject("""
				SELECT COUNT(*) FROM information_schema.tables
				 WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE'
				   AND table_name <> 'flyway_schema_history'""", Integer.class)).isEqualTo(21);
		assertThat(jdbc.queryForObject(
				"SELECT COUNT(*) FROM information_schema.views WHERE table_schema = DATABASE()", Integer.class))
				.isEqualTo(3);
		assertThat(jdbc.queryForObject(
				"SELECT COUNT(*) FROM information_schema.routines WHERE routine_schema = DATABASE()", Integer.class))
				.isEqualTo(5);
		assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM courses", Integer.class)).isEqualTo(3);
		assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM exercises", Integer.class)).isEqualTo(220);
		// Tiếng Việt phải đi qua nguyên vẹn, không bị mã hoá hai lần
		assertThat(jdbc.queryForObject("SELECT title FROM courses WHERE id = 1", String.class))
				.isEqualTo("Tiếng Anh cho người Việt");
	}
}
