package com.example.backend.media.configuration;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Phục vụ ảnh tải lên tại /media/upload/**.
 *
 * Ảnh có sẵn (/media/img/**) nằm trong frontend/public và do frontend phục vụ;
 * chỉ ảnh người soạn tải lên lúc chạy mới nằm ở phía backend. Spring Security
 * mặc định gắn X-Content-Type-Options: nosniff, nên trình duyệt không "đoán" một
 * file ảnh thành HTML để chạy script.
 */
@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(MediaProperties.class)
public class MediaWebConfig implements WebMvcConfigurer {

	private final MediaProperties properties;

	public MediaWebConfig(MediaProperties properties) {
		this.properties = properties;
	}

	@Override
	public void addResourceHandlers(ResourceHandlerRegistry registry) {
		String location = properties.storageDir().resolve("upload").toUri().toString();
		registry.addResourceHandler("/media/upload/**")
				.addResourceLocations(location.endsWith("/") ? location : location + "/");
	}
}
