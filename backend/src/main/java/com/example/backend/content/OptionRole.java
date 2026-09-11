package com.example.backend.content;

import com.example.backend.shared.persistence.CodedEnum;
import com.example.backend.shared.persistence.CodedEnumConverter;
import jakarta.persistence.Converter;

/**
 * Vai trò của một hàng exercise_options — MỘT bảng phục vụ cả 4 dạng bài:
 * <ul>
 *   <li>CHOICE: ảnh (picture_selection) hoặc từ gợi ý (fill_blank)</li>
 *   <li>TOKEN: thẻ từ ĐÚNG trong word_bank; position = thứ tự đúng của câu</li>
 *   <li>DISTRACTOR: thẻ nhiễu trong word_bank</li>
 *   <li>PAIR_LEFT / PAIR_RIGHT: hai cột của matching_pairs, cùng pair_key là một cặp</li>
 * </ul>
 */
public enum OptionRole implements CodedEnum {
	CHOICE("choice"),
	TOKEN("token"),
	DISTRACTOR("distractor"),
	PAIR_LEFT("pair_left"),
	PAIR_RIGHT("pair_right");

	private final String code;

	OptionRole(String code) {
		this.code = code;
	}

	@Override
	public String code() {
		return code;
	}

	@Converter(autoApply = true)
	public static class DbConverter extends CodedEnumConverter<OptionRole> {
		public DbConverter() {
			super(OptionRole.class);
		}
	}
}
