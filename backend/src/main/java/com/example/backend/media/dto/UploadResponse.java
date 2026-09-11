package com.example.backend.media.dto;

/** @param deduplicated true khi file trùng ảnh đã có — không ghi thêm bản sao. */
public record UploadResponse(MediaDto asset, boolean deduplicated) {
}
