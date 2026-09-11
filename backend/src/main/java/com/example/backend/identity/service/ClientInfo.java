package com.example.backend.identity.service;

import com.example.backend.shared.util.Texts;
import jakarta.servlet.http.HttpServletRequest;
import java.util.regex.Pattern;

/** IP và User-Agent của client, ghi kèm phiên đăng nhập để tra soát. */
public record ClientInfo(String ip, String userAgent) {

	private static final Pattern IPV4 = Pattern.compile("^(\\d{1,3})\\.(\\d{1,3})\\.(\\d{1,3})\\.(\\d{1,3})$");

	/** Ưu tiên header của reverse proxy (Nginx, load balancer) vì remoteAddr lúc đó là IP của proxy. */
	public static ClientInfo from(HttpServletRequest request) {
		String forwarded = request.getHeader("X-Forwarded-For");
		String ip = forwarded != null && !forwarded.isBlank()
				? forwarded.split(",")[0].trim()
				: request.getHeader("X-Real-IP");
		if (ip == null) {
			ip = request.getRemoteAddr();
		}
		return new ClientInfo(ip, Texts.truncate(request.getHeader("User-Agent"), 255));
	}

	/**
	 * IPv4 -> 4 byte. Địa chỉ lạ thì bỏ qua (null), không để việc ghi log làm hỏng
	 * luồng đăng nhập. Cố ý không dùng InetAddress.getByName: với chuỗi không phải
	 * IP, hàm đó đi tra DNS — mà chuỗi này lấy từ header do client tự gửi.
	 */
	public byte[] ipBytes() {
		if (ip == null) {
			return null;
		}
		var matcher = IPV4.matcher(ip);
		if (!matcher.matches()) {
			return null;
		}
		byte[] out = new byte[4];
		for (int i = 0; i < 4; i++) {
			int part = Integer.parseInt(matcher.group(i + 1));
			if (part > 255) {
				return null;
			}
			out[i] = (byte) part;
		}
		return out;
	}
}
