package com.example.backend.content.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** Ngôn ngữ (vi, en). Chỉ đọc — do seed khai báo. */
@Entity
@Table(name = "languages")
@Getter
@NoArgsConstructor
public class Language {

	@Id
	private Integer id;

	private String code;

	private String name;

	@Column(name = "native_name")
	private String nativeName;

	@Column(name = "flag_emoji")
	private String flagEmoji;

	@Column(name = "is_active")
	private boolean active;
}
