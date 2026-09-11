package com.example.backend.shared.persistence;

import java.util.Arrays;

/**
 * Enum có mã lưu trong database khác tên hằng Java: cột ENUM('word_bank', ...)
 * của MySQL dùng chữ thường gạch dưới, còn hằng Java viết HOA. Mã này cũng chính
 * là giá trị JSON trả cho client (các enum gắn {@code @JsonValue} lên {@link #code()}).
 */
public interface CodedEnum {

	String code();

	static <E extends Enum<E> & CodedEnum> E fromCode(Class<E> type, String code) {
		if (code == null) {
			return null;
		}
		return Arrays.stream(type.getEnumConstants())
				.filter(value -> value.code().equals(code))
				.findFirst()
				.orElseThrow(() -> new IllegalArgumentException(
						"Gia tri '" + code + "' khong hop le cho " + type.getSimpleName()));
	}
}
