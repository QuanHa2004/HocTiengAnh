package com.example.backend.shared.exception;

/** Một lỗi kiểm tra dữ liệu: trường nào (đường dẫn dạng "choices.0.label") và vì sao. */
public record ValidationIssue(String path, String message) {

	/** "choices[0].label" (Bean Validation) -> "choices.0.label" — cùng định dạng với bản Node cũ. */
	public static String normalizePath(String path) {
		return path.replaceAll("\\[(\\d+)]", ".$1").replaceAll("<[^>]*>", "").replaceAll("\\.+$", "");
	}
}
