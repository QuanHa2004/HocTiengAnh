package com.example.backend.shared.controller;

import java.util.LinkedHashMap;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** GET /api/health — kiểm tra nhanh ứng dụng và kết nối MySQL. */
@RestController
@RequiredArgsConstructor
public class HealthController {

	private final JdbcTemplate jdbcTemplate;

	@GetMapping("/api/health")
	Map<String, Object> health() {
		long started = System.nanoTime();
		boolean up;
		try {
			Integer one = jdbcTemplate.queryForObject("SELECT 1", Integer.class);
			up = one != null && one == 1;
		} catch (RuntimeException exception) {
			up = false;
		}

		Map<String, Object> body = new LinkedHashMap<>();
		body.put("status", up ? "healthy" : "degraded");
		body.put("database", up ? "up" : "down");
		body.put("latencyMs", (System.nanoTime() - started) / 1_000_000);
		return body;
	}
}
