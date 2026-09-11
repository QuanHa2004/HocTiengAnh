package com.example.backend.learning.controller;

import com.example.backend.identity.CurrentUser;
import com.example.backend.learning.dto.SessionDtos.AbandonResponse;
import com.example.backend.learning.dto.SessionDtos.AnswerRequest;
import com.example.backend.learning.dto.SessionDtos.AnswerResponse;
import com.example.backend.learning.dto.SessionDtos.CompleteResponse;
import com.example.backend.learning.dto.SessionDtos.SessionPayload;
import com.example.backend.learning.dto.SessionDtos.StartLessonRequest;
import com.example.backend.learning.dto.SessionDtos.StartPracticeRequest;
import com.example.backend.learning.entity.LearningEnums.SessionState;
import com.example.backend.learning.service.AnswerService;
import com.example.backend.learning.service.CompletionService;
import com.example.backend.learning.service.HeartService;
import com.example.backend.learning.service.SessionService;
import com.example.backend.learning.service.SessionService.StartResult;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Vòng đời một phiên học: mở -> trả lời từng câu -> chốt bài (hoặc bỏ dở). */
@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class SessionController {

	private final SessionService sessionService;
	private final AnswerService answerService;
	private final CompletionService completionService;
	private final HeartService heartService;

	/** POST /api/lessons/:id/start — 201 khi mở phiên mới, 200 khi tiếp tục phiên cũ. */
	@PostMapping("/lessons/{lessonId}/start")
	ResponseEntity<SessionPayload> startLesson(@AuthenticationPrincipal CurrentUser user,
			@PathVariable int lessonId, @Valid @RequestBody StartLessonRequest input) {
		return respond(sessionService.startLesson(user, lessonId, input.idempotencyKey()));
	}

	/** POST /api/practice/start — bài luyện tập để hồi tim. */
	@PostMapping("/practice/start")
	ResponseEntity<SessionPayload> startPractice(@AuthenticationPrincipal CurrentUser user,
			@Valid @RequestBody StartPracticeRequest input) {
		return respond(sessionService.startPractice(user, input));
	}

	/** GET /api/sessions/active — phiên đang dở gần nhất, nếu có. */
	@GetMapping("/sessions/active")
	SessionPayload active(@AuthenticationPrincipal CurrentUser user) {
		return sessionService.active(user);
	}

	@GetMapping("/sessions/{sessionId}")
	SessionPayload get(@AuthenticationPrincipal CurrentUser user, @PathVariable long sessionId) {
		return sessionService.get(user, sessionId).with(heartService.currentState(user.id()), null);
	}

	@PostMapping("/sessions/{sessionId}/answer")
	AnswerResponse answer(@AuthenticationPrincipal CurrentUser user, @PathVariable long sessionId,
			@Valid @RequestBody AnswerRequest input) {
		return answerService.answer(user, sessionId, input);
	}

	@PostMapping("/sessions/{sessionId}/complete")
	CompleteResponse complete(@AuthenticationPrincipal CurrentUser user, @PathVariable long sessionId) {
		return completionService.complete(user, sessionId);
	}

	@PostMapping("/sessions/{sessionId}/abandon")
	AbandonResponse abandon(@AuthenticationPrincipal CurrentUser user, @PathVariable long sessionId) {
		return new AbandonResponse(sessionService.abandon(user, sessionId), SessionState.ABANDONED);
	}

	private static ResponseEntity<SessionPayload> respond(StartResult result) {
		return ResponseEntity.status(result.created() ? HttpStatus.CREATED : HttpStatus.OK).body(result.payload());
	}
}
