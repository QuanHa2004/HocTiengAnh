package com.example.backend.content;

import com.example.backend.shared.persistence.CodedEnum;
import com.example.backend.shared.persistence.CodedEnumConverter;
import com.fasterxml.jackson.annotation.JsonValue;
import jakarta.persistence.Converter;

/** Bốn dạng bài tập của bản tối giản. */
public enum ExerciseType implements CodedEnum {
	WORD_BANK("word_bank"),
	MATCHING_PAIRS("matching_pairs"),
	PICTURE_SELECTION("picture_selection"),
	FILL_BLANK("fill_blank");

	private final String code;

	ExerciseType(String code) {
		this.code = code;
	}

	@Override
	@JsonValue
	public String code() {
		return code;
	}

	@Converter(autoApply = true)
	public static class DbConverter extends CodedEnumConverter<ExerciseType> {
		public DbConverter() {
			super(ExerciseType.class);
		}
	}
}
