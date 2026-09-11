/**
 * Hạ tầng dùng chung cho mọi module: định dạng lỗi API, tiện ích, nền persistence.
 *
 * Module OPEN — các module khác được dùng cả package con của nó. Chỉ đặt vào đây
 * những thứ KHÔNG mang nghiệp vụ; hễ một lớp bắt đầu biết "tim", "bài học" hay
 * "khoá học" là nó thuộc về module nghiệp vụ tương ứng.
 */
@ApplicationModule(displayName = "Shared kernel", type = ApplicationModule.Type.OPEN)
package com.example.backend.shared;

import org.springframework.modulith.ApplicationModule;
