package com.example.backend.learning.service;

import com.example.backend.learning.entity.AppConfig;
import com.example.backend.learning.repository.AppConfigRepository;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Đọc tham số cân bằng game từ bảng app_config.
 *
 * Cache trong bộ nhớ 60 giây: các giá trị này được đọc ở gần như mọi request
 * (tính tim hồi, tính XP) nhưng chỉ đổi khi người vận hành chỉnh luật chơi.
 */
@Service
@RequiredArgsConstructor
public class GameConfigService {

	public record HeartsConfig(int max, int regenSeconds) {
	}

	public record XpConfig(int perfectBonus, int practiceXp, int levelDivisor) {
	}

	private static final Duration TTL = Duration.ofSeconds(60);

	private record Cached(JsonNode value, Instant at) {
	}

	private final AppConfigRepository repository;
	private final ObjectMapper objectMapper;
	private final Clock clock;
	private final Map<String, Cached> cache = new ConcurrentHashMap<>();

	public HeartsConfig hearts() {
		JsonNode node = read("hearts");
		return new HeartsConfig(intOf(node, "max", 5), Math.max(1, intOf(node, "regen_seconds", 1800)));
	}

	public XpConfig xp() {
		JsonNode node = read("xp");
		return new XpConfig(intOf(node, "perfect_bonus", 5), intOf(node, "practice_xp", 5),
				Math.max(1, intOf(node, "level_divisor", 50)));
	}

	public int defaultDailyGoal() {
		return intOf(read("goal"), "default_daily_xp", 30);
	}

	/** Xoá cache — gọi sau khi sửa app_config. */
	public void invalidate() {
		cache.clear();
	}

	private JsonNode read(String key) {
		Instant now = clock.instant();
		Cached hit = cache.get(key);
		if (hit != null && hit.at().plus(TTL).isAfter(now)) {
			return hit.value();
		}
		JsonNode value = repository.findById(key).map(AppConfig::getValue).map(this::parse).orElse(null);
		cache.put(key, new Cached(value, now));
		return value;
	}

	private JsonNode parse(String json) {
		try {
			return objectMapper.readTree(json);
		} catch (JacksonException exception) {
			return null;
		}
	}

	private static int intOf(JsonNode node, String field, int fallback) {
		if (node == null || !node.has(field) || !node.get(field).isNumber()) {
			return fallback;
		}
		return node.get(field).intValue();
	}
}
