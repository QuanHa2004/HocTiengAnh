package com.example.backend.media.entity;

import com.example.backend.shared.persistence.CodedEnum;
import com.example.backend.shared.persistence.CodedEnumConverter;
import jakarta.persistence.Converter;

public enum MediaKind implements CodedEnum {
	IMAGE("image"),
	AUDIO("audio"),
	SVG("svg"),
	LOTTIE("lottie");

	private final String code;

	MediaKind(String code) {
		this.code = code;
	}

	@Override
	public String code() {
		return code;
	}

	@Converter(autoApply = true)
	public static class DbConverter extends CodedEnumConverter<MediaKind> {
		public DbConverter() {
			super(MediaKind.class);
		}
	}
}
