package com.example.backend.learning.entity;

import com.example.backend.shared.persistence.CodedEnum;
import com.example.backend.shared.persistence.CodedEnumConverter;
import com.fasterxml.jackson.annotation.JsonValue;
import jakarta.persistence.Converter;

/** Các enum của module học tập, gom một chỗ vì đều nhỏ và đi cùng nhau. */
public final class LearningEnums {

	private LearningEnums() {
	}

	/** practice = bài luyện tập hồi tim: sai không trừ tim, xong được +1 tim. */
	public enum SessionMode implements CodedEnum {
		LESSON("lesson"),
		PRACTICE("practice"),
		UNIT_TEST("unit_test");

		private final String code;

		SessionMode(String code) {
			this.code = code;
		}

		@Override
		@JsonValue
		public String code() {
			return code;
		}
	}

	/** failed = hết tim giữa chừng; abandoned = người học bấm X thoát bài. */
	public enum SessionState implements CodedEnum {
		ACTIVE("active"),
		COMPLETED("completed"),
		ABANDONED("abandoned"),
		FAILED("failed");

		private final String code;

		SessionState(String code) {
			this.code = code;
		}

		@Override
		@JsonValue
		public String code() {
			return code;
		}
	}

	public enum ProgressStatus implements CodedEnum {
		IN_PROGRESS("in_progress"),
		COMPLETED("completed");

		private final String code;

		ProgressStatus(String code) {
			this.code = code;
		}

		@Override
		public String code() {
			return code;
		}
	}

	@Converter(autoApply = true)
	public static class SessionModeConverter extends CodedEnumConverter<SessionMode> {
		public SessionModeConverter() {
			super(SessionMode.class);
		}
	}

	@Converter(autoApply = true)
	public static class SessionStateConverter extends CodedEnumConverter<SessionState> {
		public SessionStateConverter() {
			super(SessionState.class);
		}
	}

	@Converter(autoApply = true)
	public static class ProgressStatusConverter extends CodedEnumConverter<ProgressStatus> {
		public ProgressStatusConverter() {
			super(ProgressStatus.class);
		}
	}
}
