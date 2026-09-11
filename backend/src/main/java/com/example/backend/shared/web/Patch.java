package com.example.backend.shared.web;

import com.example.backend.shared.exception.ApiException;
import com.example.backend.shared.exception.ValidationIssue;
import java.util.ArrayList;
import java.util.List;
import tools.jackson.databind.JsonNode;

/**
 * Body của một request PATCH: giá trị đã kiểm tra + biết trường nào CÓ MẶT.
 *
 * Record Java không phân biệt được "không gửi trường này" với "gửi null", mà với
 * PATCH hai thứ đó khác hẳn nhau: {@code "description": null} là xoá mô tả, còn
 * không gửi description là giữ nguyên. Vì vậy giữ lại cây JSON gốc để hỏi.
 */
public record Patch<T>(T value, JsonNode raw) {

	public boolean has(String field) {
		return raw.has(field);
	}

	/** Trường không cho phép null: có mặt mà null là lỗi 422. */
	public void rejectNulls(String... fields) {
		List<ValidationIssue> issues = new ArrayList<>();
		for (String field : fields) {
			if (raw.has(field) && raw.get(field).isNull()) {
				issues.add(new ValidationIssue(field, "Khong duoc de trong"));
			}
		}
		if (!issues.isEmpty()) {
			throw ApiException.validation(issues);
		}
	}

	/** Không có trường nào trong danh sách được gửi lên -> không có gì để cập nhật. */
	public void requireAny(String... fields) {
		for (String field : fields) {
			if (raw.has(field)) {
				return;
			}
		}
		throw ApiException.badRequest("Khong co truong nao de cap nhat");
	}
}
