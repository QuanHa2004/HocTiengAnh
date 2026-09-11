package com.example.backend.content.entity;

import com.example.backend.content.OptionRole;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Lựa chọn / thẻ từ / ô nối của câu hỏi. Xem {@link OptionRole}. */
@Entity
@Table(name = "exercise_options")
@Getter
@Setter
@NoArgsConstructor
public class ExerciseOption {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "exercise_id", nullable = false)
	private Long exerciseId;

	@Column(nullable = false)
	private int position;

	@Column(nullable = false)
	private OptionRole role = OptionRole.CHOICE;

	@Column(name = "pair_key", length = 32)
	private String pairKey;

	private String label;

	private String sublabel;

	@Column(name = "image_asset_id")
	private Long imageAssetId;

	@Column(name = "audio_asset_id")
	private Long audioAssetId;

	@Column(name = "is_correct", nullable = false)
	private boolean correct;
}
