package com.example.backend.shared.configuration;

import java.time.Clock;
import java.time.Duration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
public class TimeConfig {

	/**
	 * Đồng hồ UTC làm tròn tới giây.
	 *
	 * Các cột TIMESTAMP không lưu phần lẻ giây và MySQL LÀM TRÒN (không cắt) khi
	 * ghi — một mốc 10:00:00.7 sẽ thành 10:00:01, tức là nằm ở tương lai so với
	 * chính lúc tạo. Làm tròn ngay từ đồng hồ thì giá trị trong Java và trong
	 * database luôn trùng nhau, phép tính hồi tim không lệch giây nào.
	 */
	@Bean
	Clock clock() {
		return Clock.tick(Clock.systemUTC(), Duration.ofSeconds(1));
	}
}
