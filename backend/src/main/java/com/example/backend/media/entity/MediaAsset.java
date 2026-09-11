package com.example.backend.media.entity;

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

/**
 * Một file media. {@code storageKey} cố ý KHÔNG chứa tên miền: đổi sang S3/R2
 * sau này chỉ cần đổi app.media.base-url, không phải sửa dữ liệu.
 */
@Entity
@Table(name = "media_assets")
@Getter
@Setter
@NoArgsConstructor
public class MediaAsset {

	/** Tiền tố của ảnh tải lên, tách khỏi ảnh có sẵn trong repo (img/...). */
	public static final String UPLOAD_PREFIX = "upload/";

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false)
	private MediaKind kind;

	@Column(name = "storage_key", nullable = false)
	private String storageKey;

	@Column(name = "mime_type", nullable = false, length = 64)
	private String mimeType;

	private Integer bytes;

	@Column(name = "duration_ms")
	private Integer durationMs;

	private Integer width;

	private Integer height;

	@Column(name = "alt_text")
	private String altText;

	/** SHA-256 nội dung — khử trùng lặp khi tải lên. */
	@Column(length = 64)
	private String checksum;

	@Column(name = "created_at", insertable = false, updatable = false)
	private Instant createdAt;

	public boolean isUpload() {
		return storageKey != null && storageKey.startsWith(UPLOAD_PREFIX);
	}
}
