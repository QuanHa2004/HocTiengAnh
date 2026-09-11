package com.example.backend.identity.dto;

/** {@code { "user": ... }} — user là null khi chưa đăng nhập (GET /api/auth/me). */
public record UserEnvelope(UserDto user) {
}
