package com.example.backend.identity.configuration;

import com.example.backend.identity.service.AdminAccountService;
import com.example.backend.identity.service.AdminAccountService.Outcome;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * Lúc khởi động: có ADMIN_PASSWORD thì bảo đảm tài khoản quản trị tồn tại.
 *
 * Nhờ vậy bản chạy bằng Docker không cần script Node nào để có người soạn nội
 * dung đầu tiên, và không có mật khẩu mặc định nào nằm trong mã nguồn. Cấu hình
 * sai (mật khẩu quá ngắn...) thì ứng dụng DỪNG khởi động kèm lời giải thích —
 * tốt hơn là chạy lên mà không ai đăng nhập quản trị được.
 */
@Slf4j
@Component
@RequiredArgsConstructor
@EnableConfigurationProperties(AdminProperties.class)
public class AdminBootstrap implements ApplicationRunner {

	private final AdminProperties properties;
	private final AdminAccountService accounts;

	@Override
	public void run(ApplicationArguments args) {
		if (!properties.enabled()) {
			log.info("Khong co ADMIN_PASSWORD — bo qua viec tao tai khoan quan tri");
			return;
		}
		Outcome outcome = accounts.ensureAdmin(properties.username(), properties.email(), properties.password());
		switch (outcome) {
			case CREATED -> log.info("Da tao tai khoan quan tri \"{}\"", properties.username());
			case UPDATED -> log.info("Da dong bo tai khoan quan tri \"{}\" theo bien moi truong", properties.username());
			case UNCHANGED -> log.info("Tai khoan quan tri \"{}\" da san sang", properties.username());
		}
	}
}
