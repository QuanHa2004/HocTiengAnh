package com.example.backend.learning.controller;

import com.example.backend.identity.CurrentUser;
import com.example.backend.learning.dto.CatalogDtos.CourseListResponse;
import com.example.backend.learning.dto.CatalogDtos.EnrollRequest;
import com.example.backend.learning.dto.CatalogDtos.EnrollResponse;
import com.example.backend.learning.dto.CatalogDtos.LessonResponse;
import com.example.backend.learning.dto.CatalogDtos.PathResponse;
import com.example.backend.learning.dto.CatalogDtos.UnitResponse;
import com.example.backend.learning.service.CatalogService;
import com.example.backend.learning.service.EnrollmentService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class CatalogController {

	private final CatalogService catalog;
	private final EnrollmentService enrollment;

	/** GET /api/courses — công khai; đã đăng nhập thì kèm tình trạng ghi danh. */
	@GetMapping("/courses")
	CourseListResponse courses(@AuthenticationPrincipal CurrentUser user) {
		return new CourseListResponse(catalog.courses(user));
	}

	/** POST /api/courses/:id/enroll — ghi danh (idempotent). Body tuỳ chọn: { setAsCurrent }. */
	@PostMapping("/courses/{courseId}/enroll")
	EnrollResponse enroll(@AuthenticationPrincipal CurrentUser user, @PathVariable int courseId,
			@RequestBody(required = false) EnrollRequest input) {
		boolean setAsCurrent = input == null || !Boolean.FALSE.equals(input.setAsCurrent());
		enrollment.enroll(user.id(), courseId, setAsCurrent);
		return new EnrollResponse(courseId, true);
	}

	/** GET /api/courses/:id/path — dữ liệu dựng cây bài học ở màn Học. */
	@GetMapping("/courses/{courseId}/path")
	PathResponse path(@AuthenticationPrincipal CurrentUser user, @PathVariable int courseId) {
		return catalog.path(user.id(), courseId);
	}

	/** GET /api/units/:id — chi tiết một phần. */
	@GetMapping("/units/{unitId}")
	UnitResponse unit(@AuthenticationPrincipal CurrentUser user, @PathVariable int unitId) {
		return catalog.unit(user.id(), unitId);
	}

	/** GET /api/lessons/:id — tên bài cho màn làm bài. */
	@GetMapping("/lessons/{lessonId}")
	LessonResponse lesson(@PathVariable int lessonId) {
		return new LessonResponse(catalog.lesson(lessonId));
	}
}
