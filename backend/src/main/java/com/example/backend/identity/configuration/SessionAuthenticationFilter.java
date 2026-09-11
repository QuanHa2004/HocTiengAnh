package com.example.backend.identity.configuration;

import com.example.backend.identity.CurrentUser;
import com.example.backend.identity.service.SessionCookies;
import com.example.backend.identity.service.SessionTokenService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Đọc cookie {@code ht_session}, tra phiên trong database và gắn
 * {@link CurrentUser} vào SecurityContext.
 *
 * Không có HttpSession nào: mỗi request tự xác thực lại từ cookie. Nhờ vậy thu
 * hồi phiên (đăng xuất, khoá tài khoản, đổi vai trò) có hiệu lực ngay — điều mà
 * JWT không làm được nếu không có thêm danh sách đen.
 *
 * Cố ý KHÔNG khai báo là @Component: Spring Boot sẽ tự gắn mọi Filter bean vào
 * chuỗi filter của servlet container, và filter này sẽ chạy thêm một lần ngoài
 * Spring Security. SecurityConfig tự khởi tạo nó.
 */
@RequiredArgsConstructor
public class SessionAuthenticationFilter extends OncePerRequestFilter {

	private final SessionTokenService sessionTokens;

	@Override
	protected boolean shouldNotFilter(HttpServletRequest request) {
		return !request.getRequestURI().startsWith("/api/");
	}

	@Override
	protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
			throws ServletException, IOException {
		String token = SessionCookies.read(request);
		if (token != null) {
			sessionTokens.resolve(token).ifPresent(SessionAuthenticationFilter::authenticate);
		}
		chain.doFilter(request, response);
	}

	private static void authenticate(CurrentUser user) {
		var authorities = List.of(new SimpleGrantedAuthority("ROLE_" + user.role().name()));
		var authentication = UsernamePasswordAuthenticationToken.authenticated(user, null, authorities);
		SecurityContext context = SecurityContextHolder.createEmptyContext();
		context.setAuthentication(authentication);
		SecurityContextHolder.setContext(context);
	}
}
