package com.example.backend.learning.controller;

import com.example.backend.identity.CurrentUser;
import com.example.backend.learning.dto.StatsDtos.GoalRequest;
import com.example.backend.learning.dto.StatsDtos.GoalResponse;
import com.example.backend.learning.dto.StatsDtos.HeaderStats;
import com.example.backend.learning.dto.StatsDtos.HistoryResponse;
import com.example.backend.learning.dto.StatsDtos.SummaryResponse;
import com.example.backend.learning.service.StatsService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/me")
@RequiredArgsConstructor
public class StatsController {

	private final StatsService statsService;

	/** GET /api/me/stats — mọi thứ sticky header cần: cờ, tim, XP, streak, mục tiêu. */
	@GetMapping("/stats")
	HeaderStats stats(@AuthenticationPrincipal CurrentUser user) {
		return statsService.header(user);
	}

	/** GET /api/me/summary — số liệu tổng hợp cho trang Hồ sơ. */
	@GetMapping("/summary")
	SummaryResponse summary(@AuthenticationPrincipal CurrentUser user) {
		return new SummaryResponse(statsService.totals(user.id()));
	}

	/** GET /api/me/history?limit=20 — lịch sử học gần đây. */
	@GetMapping("/history")
	HistoryResponse history(@AuthenticationPrincipal CurrentUser user,
			@RequestParam(defaultValue = "20") int limit) {
		return new HistoryResponse(statsService.history(user.id(), Math.min(Math.max(limit, 1), 50)));
	}

	/** PATCH /api/me/goal — mục tiêu XP mỗi ngày (vòng tròn tiến độ ở trang Học). */
	@PatchMapping("/goal")
	GoalResponse goal(@AuthenticationPrincipal CurrentUser user, @Valid @RequestBody GoalRequest input) {
		return new GoalResponse(statsService.updateDailyGoal(user.id(), input.dailyXpGoal()));
	}
}
