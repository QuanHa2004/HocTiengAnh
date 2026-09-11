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

/** Chặng — nhóm màu lớn trên cây bài học. */
@Entity
@Table(name = "sections")
@Getter
@Setter
@NoArgsConstructor
public class Section {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Integer id;

	@Column(name = "course_id", nullable = false)
	private Integer courseId;

	@Column(nullable = false)
	private int position;

	@Column(nullable = false, length = 120)
	private String title;

	@Column(length = 200)
	private String subtitle;

	@Column(name = "color_hex", nullable = false, length = 7)
	private String colorHex = "#58CC02";

	@Column(name = "is_published", nullable = false)
	private boolean published;
}
