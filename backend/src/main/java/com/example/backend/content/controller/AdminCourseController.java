package com.example.backend.content.controller;

import com.example.backend.content.dto.CourseAdminDtos.CourseListResponse;
import com.example.backend.content.dto.CourseAdminDtos.CourseTreeResponse;
import com.example.backend.content.dto.CourseAdminDtos.CreateCourseRequest;
import com.example.backend.content.dto.CourseAdminDtos.UpdateCourseRequest;
import com.example.backend.content.dto.IdResponse;
import com.example.backend.content.service.CourseAdminService;
import com.example.backend.shared.web.PatchReader;
import jakarta.validation.Valid;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.JsonNode;

/** /api/admin/courses — quyền editor/admin do SecurityConfig chặn cho cả /api/admin/**. */
@RestController
@RequestMapping("/api/admin/courses")
@RequiredArgsConstructor
public class AdminCourseController {

	private final CourseAdminService courseService;
	private final PatchReader patchReader;

	@GetMapping
	CourseListResponse list() {
		return courseService.list();
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	IdResponse create(@Valid @RequestBody CreateCourseRequest input) {
		return new IdResponse(courseService.create(input));
	}

	@GetMapping("/{courseId}")
	CourseTreeResponse tree(@PathVariable int courseId) {
		return courseService.tree(courseId);
	}

	@PatchMapping("/{courseId}")
	Map<String, Boolean> update(@PathVariable int courseId, @RequestBody JsonNode body) {
		courseService.update(courseId, patchReader.read(body, UpdateCourseRequest.class));
		return Map.of("updated", true);
	}

	@DeleteMapping("/{courseId}")
	Map<String, Boolean> delete(@PathVariable int courseId) {
		courseService.delete(courseId);
		return Map.of("deleted", true);
	}
}
