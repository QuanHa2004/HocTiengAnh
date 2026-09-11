package com.example.backend.content;

import com.example.backend.shared.persistence.CodedEnum;
import com.example.backend.shared.persistence.CodedEnumConverter;
import com.fasterxml.jackson.annotation.JsonValue;
import jakarta.persistence.Converter;

public enum LessonType implements CodedEnum {
	LESSON("lesson"),
	UNIT_TEST("unit_test");

	private final String code;

	LessonType(String code) {
		this.code = code;
	}

	@Override
	@JsonValue
	public String code() {
		return code;
	}

	@Converter(autoApply = true)
	public static class DbConverter extends CodedEnumConverter<LessonType> {
		public DbConverter() {
			super(LessonType.class);
		}
	}
}
