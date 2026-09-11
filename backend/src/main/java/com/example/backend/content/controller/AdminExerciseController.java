package com.example.backend.content.controller;

import com.example.backend.content.dto.ExerciseAdminDtos.ExerciseDetailResponse;
import com.example.backend.content.dto.ExerciseAdminDtos.ExerciseListResponse;
import com.example.backend.content.dto.ExerciseRequest;
import com.example.backend.content.dto.IdResponse;
import com.example.backend.content.service.ExerciseAdminService;
import jakarta.validation.Valid;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** /api/admin/exercises — kho câu hỏi. */
@RestController
@RequestMapping("/api/admin/exercises")
@RequiredArgsConstructor
public class AdminExerciseController {

	private final ExerciseAdminService exerciseService;

	/** Tham số: courseId (bắt buộc), type, q, unusedOnly=1, activeOnly=1. */
	@GetMapping
	ExerciseListResponse list(
			@RequestParam(required = false) Integer courseId,
			@RequestParam(required = false) String type,
			@RequestParam(required = false) String q,
			@RequestParam(required = false) String unusedOnly,
			@RequestParam(required = false) String activeOnly) {
		return exerciseService.list(courseId, type, q, "1".equals(unusedOnly), "1".equals(activeOnly));
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	IdResponse create(@Valid @RequestBody ExerciseRequest input) {
		return new IdResponse(exerciseService.create(input));
	}

	@GetMapping("/{exerciseId}")
	ExerciseDetailResponse detail(@PathVariable long exerciseId) {
		return exerciseService.detail(exerciseId);
	}

	/**
	 * PUT chứ không PATCH: đổi dạng bài (word_bank sang fill_blank) thì mọi option
	 * cũ mất ý nghĩa, nên gửi một payload hoàn chỉnh là cách duy nhất diễn đạt đúng.
	 */
	@PutMapping("/{exerciseId}")
	Map<String, Boolean> update(@PathVariable long exerciseId, @Valid @RequestBody ExerciseRequest input) {
		exerciseService.update(exerciseId, input);
		return Map.of("updated", true);
	}

	@DeleteMapping("/{exerciseId}")
	Map<String, Boolean> delete(@PathVariable long exerciseId) {
		exerciseService.delete(exerciseId);
		return Map.of("deleted", true);
	}
}
