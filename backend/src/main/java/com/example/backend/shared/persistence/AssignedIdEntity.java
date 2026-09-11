package com.example.backend.shared.persistence;

import jakarta.persistence.MappedSuperclass;
import jakarta.persistence.PostLoad;
import jakarta.persistence.PostPersist;
import jakarta.persistence.Transient;
import org.springframework.data.domain.Persistable;

/**
 * Nền cho entity có khoá do ứng dụng gán (user_stats.user_id, khoá tổ hợp
 * (user_id, lesson_id)...).
 *
 * Mặc định Spring Data coi entity có id khác null là "đã tồn tại" và gọi merge —
 * tức là một câu SELECT thừa trước mỗi lần INSERT. Đánh dấu rõ entity mới/cũ để
 * save() đi thẳng tới persist().
 */
@MappedSuperclass
public abstract class AssignedIdEntity<ID> implements Persistable<ID> {

	@Transient
	private boolean isNew = true;

	@Override
	public boolean isNew() {
		return isNew;
	}

	@PostLoad
	@PostPersist
	void markNotNew() {
		this.isNew = false;
	}
}
