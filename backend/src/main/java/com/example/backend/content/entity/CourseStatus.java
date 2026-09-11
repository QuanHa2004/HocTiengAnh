package com.example.backend.content.entity;

import com.example.backend.shared.persistence.CodedEnum;
import com.example.backend.shared.persistence.CodedEnumConverter;
import com.fasterxml.jackson.annotation.JsonValue;
import jakarta.persistence.Converter;

public enum CourseStatus implements CodedEnum {
	DRAFT("draft"),
	PUBLISHED("published"),
	ARCHIVED("archived");

	private final String code;

	CourseStatus(String code) {
		this.code = code;
	}

	@Override
	@JsonValue
	public String code() {
		return code;
	}

	@Converter(autoApply = true)
	public static class DbConverter extends CodedEnumConverter<CourseStatus> {
		public DbConverter() {
			super(CourseStatus.class);
		}
	}
}
