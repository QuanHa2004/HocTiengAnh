package com.example.backend.identity.service;

import com.example.backend.identity.UserDirectory;
import com.example.backend.identity.repository.UserRepository;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
class UserDirectoryService implements UserDirectory {

	private final UserRepository users;
	private final Clock clock;

	@Override
	@Transactional
	public void setCurrentCourse(long userId, int courseId) {
		users.updateCurrentCourse(userId, courseId);
	}

	@Override
	@Transactional
	public void markActive(long userId) {
		Instant now = clock.instant();
		users.touchLastActive(userId, now, now.minus(Duration.ofMinutes(5)));
	}
}
