package com.example.backend.media.controller;

import com.example.backend.media.dto.MediaListResponse;
import com.example.backend.media.dto.UploadResponse;
import com.example.backend.media.service.MediaService;
import com.example.backend.shared.exception.ApiException;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartHttpServletRequest;

/** /api/admin/media — ảnh cho câu "chọn hình". Quyền editor/admin do SecurityConfig chặn. */
@RestController
@RequestMapping("/api/admin/media")
@RequiredArgsConstructor
public class AdminMediaController {

	private final MediaService mediaService;

	@GetMapping
	MediaListResponse list(@RequestParam(required = false) String q) {
		return new MediaListResponse(mediaService.list(q));
	}

	/**
	 * POST /api/admin/media — tải ảnh lên (multipart/form-data): trường {@code file}
	 * bắt buộc, {@code altText} tuỳ chọn. 200 chứ không 201 khi trùng: không có tài
	 * nguyên mới nào được tạo ra.
	 */
	@PostMapping
	ResponseEntity<UploadResponse> upload(HttpServletRequest request) {
		if (!(request instanceof MultipartHttpServletRequest multipart)) {
			throw ApiException.badRequest("Yeu cau phai la multipart/form-data");
		}
		UploadResponse result = mediaService.upload(multipart.getFile("file"), multipart.getParameter("altText"));
		return ResponseEntity.status(result.deduplicated() ? HttpStatus.OK : HttpStatus.CREATED).body(result);
	}

	@DeleteMapping("/{assetId}")
	Map<String, Boolean> delete(@PathVariable long assetId) {
		mediaService.delete(assetId);
		return Map.of("deleted", true);
	}
}
