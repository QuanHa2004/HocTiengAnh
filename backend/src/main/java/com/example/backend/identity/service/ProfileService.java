package com.example.backend.identity.service;

import com.example.backend.identity.CurrentCourseChanged;
import com.example.backend.identity.CurrentUser;
import com.example.backend.identity.dto.UpdateProfileRequest;
import com.example.backend.identity.dto.UserDto;
import com.example.backend.identity.entity.User;
import com.example.backend.identity.mapper.UserMapper;
import com.example.backend.identity.repository.UserRepository;
import com.example.backend.shared.exception.ApiException;
import com.example.backend.shared.web.Patch;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ProfileService {

	private final UserRepository users;
	private final UserMapper userMapper;
	private final ApplicationEventPublisher events;

	/** PATCH /api/me — chỉ ghi những trường có mặt trong body. */
	@Transactional
	public UserDto update(CurrentUser current, Patch<UpdateProfileRequest> patch) {
		patch.rejectNulls("timezone");
		UpdateProfileRequest input = patch.value();

		User user = users.findById(current.id()).orElseThrow(ApiException::unauthorized);

		// Đổi khoá học thì ghi danh luôn. Phát sự kiện TRƯỚC khi sửa entity: người
		// nghe truy vấn database, và Hibernate sẽ flush mọi thay đổi đang chờ trước
		// truy vấn đó — current_course_id trỏ tới khoá không tồn tại sẽ nổ khoá ngoại
		// (409) thay vì để người nghe báo đúng 404 "Khoa hoc khong ton tai".
		if (patch.has("currentCourseId") && input.currentCourseId() != null) {
			events.publishEvent(new CurrentCourseChanged(user.getId(), input.currentCourseId()));
		}

		if (patch.has("displayName")) {
			user.setDisplayName(input.displayName());
		}
		if (patch.has("avatarUrl")) {
			user.setAvatarUrl(input.avatarUrl());
		}
		if (patch.has("timezone")) {
			Timezones.require(input.timezone());
			user.setTimezone(input.timezone());
		}
		if (patch.has("currentCourseId")) {
			user.setCurrentCourseId(input.currentCourseId());
		}

		return userMapper.toDto(user);
	}
}
