package com.example.backend.media.configuration;

import java.nio.file.Path;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * @param baseUrl    gốc URL ghép trước storage_key ("/media", hoặc tên miền CDN)
 * @param storageDir thư mục gốc chứa ảnh tải lên; file nằm ở {storageDir}/upload/
 */
@ConfigurationProperties("app.media")
public record MediaProperties(String baseUrl, Path storageDir) {

	public MediaProperties {
		if (baseUrl == null || baseUrl.isBlank()) {
			baseUrl = "/media";
		}
		baseUrl = baseUrl.replaceAll("/+$", "");
		if (storageDir == null) {
			storageDir = Path.of("storage", "media");
		}
		storageDir = storageDir.toAbsolutePath().normalize();
	}

	public String publicUrl(String storageKey) {
		return baseUrl + "/" + storageKey.replaceAll("^/+", "");
	}
}
