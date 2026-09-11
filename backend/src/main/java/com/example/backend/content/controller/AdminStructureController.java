package com.example.backend.content.controller;

import com.example.backend.content.dto.IdResponse;
import com.example.backend.content.dto.StructureDtos.CreateLessonRequest;
import com.example.backend.content.dto.StructureDtos.CreateSectionRequest;
import com.example.backend.content.dto.StructureDtos.CreateUnitRequest;
import com.example.backend.content.dto.StructureDtos.LessonDetailResponse;
import com.example.backend.content.dto.StructureDtos.SetLessonExercisesRequest;
import com.example.backend.content.dto.StructureDtos.UpdateLessonRequest;
import com.example.backend.content.dto.StructureDtos.UpdateSectionRequest;
import com.example.backend.content.dto.StructureDtos.UpdateUnitRequest;
import com.example.backend.content.service.StructureAdminService;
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
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.JsonNode;

/** Chặng, phần, bài học: /api/admin/sections, /units, /lessons. */
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminStructureController {

	private final StructureAdminService structure;
	private final PatchReader patchReader;

	@PostMapping("/sections")
	@ResponseStatus(HttpStatus.CREATED)
	IdResponse createSection(@Valid @RequestBody CreateSectionRequest input) {
		return new IdResponse(structure.createSection(input));
	}

	@PatchMapping("/sections/{sectionId}")
	Map<String, Boolean> updateSection(@PathVariable int sectionId, @RequestBody JsonNode body) {
		structure.updateSection(sectionId, patchReader.read(body, UpdateSectionRequest.class));
		return Map.of("updated", true);
	}

	@DeleteMapping("/sections/{sectionId}")
	Map<String, Boolean> deleteSection(@PathVariable int sectionId) {
		structure.deleteSection(sectionId);
		return Map.of("deleted", true);
	}

	@PostMapping("/units")
	@ResponseStatus(HttpStatus.CREATED)
	IdResponse createUnit(@Valid @RequestBody CreateUnitRequest input) {
		return new IdResponse(structure.createUnit(input));
	}

	@PatchMapping("/units/{unitId}")
	Map<String, Boolean> updateUnit(@PathVariable int unitId, @RequestBody JsonNode body) {
		structure.updateUnit(unitId, patchReader.read(body, UpdateUnitRequest.class));
		return Map.of("updated", true);
	}

	@DeleteMapping("/units/{unitId}")
	Map<String, Boolean> deleteUnit(@PathVariable int unitId) {
		structure.deleteUnit(unitId);
		return Map.of("deleted", true);
	}

	@PostMapping("/lessons")
	@ResponseStatus(HttpStatus.CREATED)
	IdResponse createLesson(@Valid @RequestBody CreateLessonRequest input) {
		return new IdResponse(structure.createLesson(input));
	}

	@GetMapping("/lessons/{lessonId}")
	LessonDetailResponse lesson(@PathVariable int lessonId) {
		return structure.lessonDetail(lessonId);
	}

	@PatchMapping("/lessons/{lessonId}")
	Map<String, Boolean> updateLesson(@PathVariable int lessonId, @RequestBody JsonNode body) {
		structure.updateLesson(lessonId, patchReader.read(body, UpdateLessonRequest.class));
		return Map.of("updated", true);
	}

	@DeleteMapping("/lessons/{lessonId}")
	Map<String, Boolean> deleteLesson(@PathVariable int lessonId) {
		structure.deleteLesson(lessonId);
		return Map.of("deleted", true);
	}

	/** PUT /api/admin/lessons/:id/exercises — thay CẢ danh sách câu hỏi của bài. */
	@PutMapping("/lessons/{lessonId}/exercises")
	Map<String, Integer> setExercises(@PathVariable int lessonId, @Valid @RequestBody SetLessonExercisesRequest input) {
		return Map.of("count", structure.setExercises(lessonId, input.exerciseIds()));
	}
}
