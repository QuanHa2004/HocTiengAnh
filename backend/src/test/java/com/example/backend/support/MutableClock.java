package com.example.backend.support;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;

/**
 * Đồng hồ test chỉnh được bằng tay: streak, "hôm nay" và hồi tim đều phụ thuộc
 * thời gian, nên test phải tự tua giờ thay vì ngồi chờ 30 phút.
 *
 * Luôn làm tròn tới giây như đồng hồ thật (TimeConfig) — cột TIMESTAMP không lưu
 * phần lẻ giây.
 */
public class MutableClock extends Clock {

	private volatile Instant now;

	public MutableClock(Instant start) {
		set(start);
	}

	public void set(Instant instant) {
		this.now = instant.truncatedTo(ChronoUnit.SECONDS);
	}

	public void advance(Duration duration) {
		set(now.plus(duration));
	}

	@Override
	public Instant instant() {
		return now;
	}

	@Override
	public ZoneId getZone() {
		return ZoneOffset.UTC;
	}

	/** Cùng mốc thời gian, khác múi giờ — và vẫn đi theo mọi lần tua của đồng hồ gốc. */
	@Override
	public Clock withZone(ZoneId zone) {
		MutableClock source = this;
		return new Clock() {
			@Override
			public Instant instant() {
				return source.instant();
			}

			@Override
			public ZoneId getZone() {
				return zone;
			}

			@Override
			public Clock withZone(ZoneId other) {
				return source.withZone(other);
			}
		};
	}
}
