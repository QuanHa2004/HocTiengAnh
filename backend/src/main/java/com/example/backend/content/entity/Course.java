package com.example.backend.content.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Khoá học: cặp (ngôn ngữ giao diện -> ngôn ngữ học), ví dụ vi -> en. */
@Entity
@Table(name = "courses")
@Getter
@Setter
@NoArgsConstructor
public class Course {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Integer id;

	@Column(nullable = false, length = 64)
	private String slug;

	@Column(name = "from_language_id", nullable = false)
	private Integer fromLanguageId;

	@Column(name = "learning_language_id", nullable = false)
	private Integer learningLanguageId;

	@Column(nullable = false, length = 120)
	private String title;

	@Column(length = 500)
	private String description;

	@Column(name = "icon_asset_id")
	private Long iconAssetId;

	@Column(nullable = false)
	private CourseStatus status = CourseStatus.DRAFT;

	/** Tăng mỗi lần sửa nội dung -> client biết cache cũ đã hết hạn. */
	@Column(name = "content_version", nullable = false)
	private int contentVersion = 1;

	@Column(nullable = false)
	private int position;

	@Column(name = "created_at", insertable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at", insertable = false, updatable = false)
	private Instant updatedAt;
}
