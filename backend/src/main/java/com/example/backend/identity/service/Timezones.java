package com.example.backend.identity.service;

import com.example.backend.shared.exception.ApiException;
import java.time.DateTimeException;
import java.time.ZoneId;

/** Múi giờ phải là tên IANA hợp lệ — nó quyết định "hôm nay" khi tính streak. */
final class Timezones {

	private Timezones() {
	}

	static void require(String timezone) {
		try {
			ZoneId.of(timezone);
		} catch (DateTimeException exception) {
			throw ApiException.validation("timezone", "Mui gio khong hop le");
		}
	}
}
