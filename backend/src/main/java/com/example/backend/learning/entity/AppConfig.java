package com.example.backend.learning.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * Tham số cân bằng game (tim hồi bao lâu, XP mỗi bài...). Đổi số ở đây là đổi
 * luật chơi mà không cần deploy lại code.
 */
@Entity
@Table(name = "app_config")
@Getter
@NoArgsConstructor
public class AppConfig {

	@Id
	@Column(name = "config_key")
	private String key;

	/** Cột JSON. */
	@Column(name = "config_value", columnDefinition = "json")
	private String value;

	private String description;
}
