package com.example.backend.identity.entity;

import com.example.backend.shared.persistence.CodedEnum;
import com.example.backend.shared.persistence.CodedEnumConverter;
import jakarta.persistence.Converter;

public enum UserStatus implements CodedEnum {
	ACTIVE("active"),
	SUSPENDED("suspended"),
	DELETED("deleted");

	private final String code;

	UserStatus(String code) {
		this.code = code;
	}

	@Override
	public String code() {
		return code;
	}

	@Converter(autoApply = true)
	public static class DbConverter extends CodedEnumConverter<UserStatus> {
		public DbConverter() {
			super(UserStatus.class);
		}
	}
}
