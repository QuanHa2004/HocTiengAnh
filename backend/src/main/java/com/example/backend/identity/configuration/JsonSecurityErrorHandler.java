package com.example.backend.identity.configuration;

import com.example.backend.shared.exception.ErrorCode;
import com.example.backend.shared.exception.ErrorResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.security.web.csrf.CsrfException;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

/**
 * Lỗi phát sinh ở tầng filter (chưa tới controller) cũng phải có đúng hình dạng
 * JSON như mọi lỗi khác.
 *
 * Phân biệt 401/403 là cố ý: giao diện thấy 401 thì đưa về trang đăng nhập, thấy
 * 403 thì báo "không đủ quyền" — hai hành vi khác hẳn nhau.
 */
@Component
@RequiredArgsConstructor
public class JsonSecurityErrorHandler implements AuthenticationEntryPoint, AccessDeniedHandler {

	private final ObjectMapper objectMapper;

	@Override
	public void commence(HttpServletRequest request, HttpServletResponse response,
			AuthenticationException exception) throws IOException {
		write(response, HttpServletResponse.SC_UNAUTHORIZED, ErrorCode.UNAUTHORIZED, "Ban can dang nhap");
	}

	@Override
	public void handle(HttpServletRequest request, HttpServletResponse response,
			AccessDeniedException exception) throws IOException {
		String message = exception instanceof CsrfException
				? "Thieu hoac sai CSRF token, hay tai lai trang"
				: "Chuc nang nay danh cho quan tri vien";
		write(response, HttpServletResponse.SC_FORBIDDEN, ErrorCode.FORBIDDEN, message);
	}

	private void write(HttpServletResponse response, int status, ErrorCode code, String message) throws IOException {
		response.setStatus(status);
		response.setContentType(MediaType.APPLICATION_JSON_VALUE);
		response.setCharacterEncoding("UTF-8");
		objectMapper.writeValue(response.getOutputStream(), ErrorResponse.of(code, message, null));
	}
}
