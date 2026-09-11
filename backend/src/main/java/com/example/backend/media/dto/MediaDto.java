package com.example.backend.media.dto;

public record MediaDto(Long id, String url, String altText, Integer width, Integer height, boolean isUpload) {
}
