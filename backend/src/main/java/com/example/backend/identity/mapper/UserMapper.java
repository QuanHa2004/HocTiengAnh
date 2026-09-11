package com.example.backend.identity.mapper;

import com.example.backend.identity.CurrentUser;
import com.example.backend.identity.dto.UserDto;
import com.example.backend.identity.entity.User;
import org.mapstruct.Mapper;

@Mapper
public interface UserMapper {

	UserDto toDto(User user);

	UserDto toDto(CurrentUser user);

	CurrentUser toCurrentUser(User user);
}
