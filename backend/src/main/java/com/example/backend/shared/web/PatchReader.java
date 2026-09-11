package com.example.backend.shared.web;

import com.example.backend.shared.exception.ApiException;
import com.example.backend.shared.exception.ValidationIssue;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import java.util.List;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** Đọc body PATCH thành {@link Patch}: chuyển kiểu + Bean Validation như @Valid. */
@Component
@RequiredArgsConstructor
public class PatchReader {

	private final ObjectMapper objectMapper;
	private final Validator validator;

	public <T> Patch<T> read(JsonNode body, Class<T> type) {
		if (body == null || !body.isObject()) {
			throw ApiException.badRequest("Body phai la JSON hop le");
		}

		T value = objectMapper.treeToValue(body, type);
		Set<ConstraintViolation<T>> violations = validator.validate(value);
		if (!violations.isEmpty()) {
			List<ValidationIssue> issues = violations.stream()
					.map(v -> new ValidationIssue(ValidationIssue.normalizePath(v.getPropertyPath().toString()), v.getMessage()))
					.toList();
			throw ApiException.validation(issues);
		}
		return new Patch<>(value, body);
	}
}
