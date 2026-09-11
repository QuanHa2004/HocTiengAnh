package com.example.backend.content.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Phần — khối bài học có header màu riêng trên cây bài học. */
@Entity
@Table(name = "units")
@Getter
@Setter
@NoArgsConstructor
public class Unit {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Integer id;

	/** Phi chuẩn hoá từ sections — suy ra từ chặng cha, KHÔNG nhận từ client. */
	@Column(name = "course_id", nullable = false)
	private Integer courseId;

	@Column(name = "section_id", nullable = false)
	private Integer sectionId;

	@Column(nullable = false)
	private int position;

	@Column(nullable = false, length = 120)
	private String title;

	private String description;

	@Column(name = "color_hex", nullable = false, length = 7)
	private String colorHex = "#58CC02";

	@Column(name = "icon_asset_id")
	private Long iconAssetId;

	/** Cache số bài ĐÃ xuất bản — cây bài học đọc cột này. Xem UnitRepository.syncLessonCount. */
	@Column(name = "lesson_count", nullable = false)
	private int lessonCount;

	@Column(name = "is_published", nullable = false)
	private boolean published;
}
