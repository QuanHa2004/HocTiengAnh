package com.example.backend.identity.controller;

import com.example.backend.identity.CurrentUser;
import com.example.backend.identity.dto.SettingsEnvelope;
import com.example.backend.identity.dto.UpdateProfileRequest;
import com.example.backend.identity.dto.UpdateSettingsRequest;
import com.example.backend.identity.dto.UserEnvelope;
import com.example.backend.identity.service.ProfileService;
import com.example.backend.identity.service.SettingsService;
import com.example.backend.shared.web.PatchReader;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.JsonNode;

@RestController
@RequestMapping("/api/me")
@RequiredArgsConstructor
public class ProfileController {

	private final ProfileService profileService;
	private final SettingsService settingsService;
	private final PatchReader patchReader;

	/** PATCH /api/me — hồ sơ, múi giờ, khoá học đang học. */
	@PatchMapping
	UserEnvelope update(@AuthenticationPrincipal CurrentUser user, @RequestBody JsonNode body) {
		return new UserEnvelope(profileService.update(user, patchReader.read(body, UpdateProfileRequest.class)));
	}

	@GetMapping("/settings")
	SettingsEnvelope settings(@AuthenticationPrincipal CurrentUser user) {
		return new SettingsEnvelope(settingsService.get(user.id()));
	}

	/** PATCH /api/me/settings — cập nhật từng phần, chỉ ghi các trường được gửi. */
	@PatchMapping("/settings")
	SettingsEnvelope updateSettings(@AuthenticationPrincipal CurrentUser user, @RequestBody JsonNode body) {
		return new SettingsEnvelope(
				settingsService.update(user.id(), patchReader.read(body, UpdateSettingsRequest.class)));
	}
}
