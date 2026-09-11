package com.example.backend.identity.configuration;

import com.example.backend.identity.service.SessionTokenService;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.AnonymousAuthenticationFilter;

/**
 * Cấu hình Spring Security cho toàn bộ API.
 *
 * <ul>
 *   <li>Xác thực: cookie phiên HttpOnly, không HttpSession, không form login.</li>
 *   <li>CSRF: kiểu SPA — server phát cookie {@code XSRF-TOKEN}, frontend gửi lại
 *       qua header {@code X-XSRF-TOKEN}. Trang của kẻ tấn công không đọc được
 *       cookie của origin này nên không giả được header.</li>
 *   <li>Phân quyền: /api/admin/** chỉ cho editor/admin. Giao diện có giấu nút
 *       "Soạn bài" thì đó chỉ là trải nghiệm — chốt chặn thật nằm ở đây.</li>
 * </ul>
 */
@Configuration(proxyBeanMethods = false)
@EnableWebSecurity
@EnableConfigurationProperties(AuthProperties.class)
public class SecurityConfig {

	@Bean
	SecurityFilterChain securityFilterChain(HttpSecurity http, SessionTokenService sessionTokens,
			JsonSecurityErrorHandler errors) throws Exception {
		http
				.csrf(csrf -> csrf.spa())
				.sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
				.httpBasic(AbstractHttpConfigurer::disable)
				.formLogin(AbstractHttpConfigurer::disable)
				.logout(AbstractHttpConfigurer::disable)
				.requestCache(AbstractHttpConfigurer::disable)
				.exceptionHandling(handling -> handling
						.authenticationEntryPoint(errors)
						.accessDeniedHandler(errors))
				.authorizeHttpRequests(auth -> auth
						.requestMatchers("/api/health", "/api/auth/**").permitAll()
						.requestMatchers(HttpMethod.GET, "/api/courses").permitAll()
						.requestMatchers("/api/admin/**").hasAnyRole("EDITOR", "ADMIN")
						.requestMatchers("/api/**").authenticated()
						.anyRequest().permitAll())
				.addFilterBefore(new SessionAuthenticationFilter(sessionTokens), AnonymousAuthenticationFilter.class);
		return http.build();
	}

	@Bean
	PasswordEncoder passwordEncoder() {
		return new ScryptPasswordEncoder();
	}
}
