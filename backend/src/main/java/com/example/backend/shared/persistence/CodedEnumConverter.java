package com.example.backend.shared.persistence;

import jakarta.persistence.AttributeConverter;

/** Chuyển enum <-> mã chuỗi của cột ENUM. Mỗi enum khai một lớp con {@code @Converter(autoApply = true)}. */
public abstract class CodedEnumConverter<E extends Enum<E> & CodedEnum> implements AttributeConverter<E, String> {

	private final Class<E> type;

	protected CodedEnumConverter(Class<E> type) {
		this.type = type;
	}

	@Override
	public String convertToDatabaseColumn(E attribute) {
		return attribute == null ? null : attribute.code();
	}

	@Override
	public E convertToEntityAttribute(String dbData) {
		return CodedEnum.fromCode(type, dbData);
	}
}
