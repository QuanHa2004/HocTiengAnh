package com.example.backend.identity.entity;

import com.example.backend.shared.persistence.CodedEnum;
import com.example.backend.shared.persistence.CodedEnumConverter;
import com.fasterxml.jackson.annotation.JsonValue;
import jakarta.persistence.Converter;

public enum Theme implements CodedEnum {
	SYSTEM("system"),
	LIGHT("light"),
	DARK("dark");

	private final String code;

	Theme(String code) {
		this.code = code;
	}

	@Override
	@JsonValue
	public String code() {
		return code;
	}

	@Converter(autoApply = true)
	public static class DbConverter extends CodedEnumConverter<Theme> {
		public DbConverter() {
			super(Theme.class);
		}
	}
}
