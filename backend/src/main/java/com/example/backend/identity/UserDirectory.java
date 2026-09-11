package com.example.backend.identity;

/** Các thao tác trên tài khoản mà module khác được phép gọi. */
public interface UserDirectory {

	/** Đặt khoá học đang mở (hiện cờ ở header). Không phát sự kiện. */
	void setCurrentCourse(long userId, int courseId);

	/** Ghi dấu vết hoạt động, tối đa 5 phút một lần. */
	void markActive(long userId);
}
