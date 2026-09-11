package com.example.backend.content;

import com.example.backend.shared.persistence.CodedEnum;
import com.example.backend.shared.persistence.CodedEnumConverter;
import jakarta.persistence.Converter;

/**
 * Thuật toán chấm. Chọn theo cột exercises.grader chứ không theo dạng bài — nhờ
 * vậy một dạng bài mới có thể dùng lại thuật toán cũ mà không sửa bộ chấm.
 */
public enum GraderType implements CodedEnum {
	EXACT("exact"),
	NORMALIZED("normalized"),
	TOKEN_ORDER("token_order"),
	SET_MATCH("set_match"),
	CHOICE("choice");

	private final String code;

	GraderType(String code) {
		this.code = code;
	}

	@Override
	public String code() {
		return code;
	}

	@Converter(autoApply = true)
	public static class DbConverter extends CodedEnumConverter<GraderType> {
		public DbConverter() {
			super(GraderType.class);
		}
	}
}
