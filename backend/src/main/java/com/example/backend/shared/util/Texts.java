package com.example.backend.shared.util;

import java.util.List;

/** Chuẩn hoá chuỗi đầu vào — tương đương .trim() của zod ở bản Node cũ. */
public final class Texts {

	private Texts() {
	}

	public static String trim(String value) {
		return value == null ? null : value.trim();
	}

	/** Chuỗi rỗng sau khi trim coi như không nhập. */
	public static String trimToNull(String value) {
		String trimmed = trim(value);
		return trimmed == null || trimmed.isEmpty() ? null : trimmed;
	}

	public static List<String> trimAll(List<String> values) {
		return values == null ? null : values.stream().map(Texts::trim).toList();
	}

	public static String truncate(String value, int max) {
		return value == null || value.length() <= max ? value : value.substring(0, max);
	}
}
