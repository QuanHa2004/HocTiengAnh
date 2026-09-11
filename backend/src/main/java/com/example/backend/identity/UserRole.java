package com.example.backend.identity;

import com.example.backend.shared.persistence.CodedEnum;
import com.example.backend.shared.persistence.CodedEnumConverter;
import com.fasterxml.jackson.annotation.JsonValue;
import jakarta.persistence.Converter;

/**
 * Vai trò tài khoản. EDITOR và ADMIN hiện quyền như nhau; tách sẵn hai bậc để
 * sau này thêm việc chỉ quản trị viên được làm.
 */
public enum UserRole implements CodedEnum {
	LEARNER("learner"),
	EDITOR("editor"),
	ADMIN("admin");

	private final String code;

	UserRole(String code) {
		this.code = code;
	}

	@Override
	@JsonValue
	public String code() {
		return code;
	}

	public boolean canEditContent() {
		return this == EDITOR || this == ADMIN;
	}

	@Converter(autoApply = true)
	public static class DbConverter extends CodedEnumConverter<UserRole> {
		public DbConverter() {
			super(UserRole.class);
		}
	}
}
