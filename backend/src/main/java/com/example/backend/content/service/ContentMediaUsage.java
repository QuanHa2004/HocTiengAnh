package com.example.backend.content.service;

import com.example.backend.content.repository.ExerciseOptionRepository;
import com.example.backend.content.repository.ExerciseRepository;
import com.example.backend.media.MediaUsageProbe;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Cho module media biết ảnh còn được câu hỏi, phần học hay khoá học nào dùng. */
@Component
@RequiredArgsConstructor
class ContentMediaUsage implements MediaUsageProbe {

	private final ExerciseRepository exercises;
	private final ExerciseOptionRepository options;
	private final EntityManager entityManager;

	@Override
	@Transactional(readOnly = true)
	public long countUsages(long assetId) {
		long icons = ((Number) entityManager.createNativeQuery("""
				SELECT (SELECT COUNT(*) FROM units   WHERE icon_asset_id = :id)
				     + (SELECT COUNT(*) FROM courses WHERE icon_asset_id = :id)
				""").setParameter("id", assetId).getSingleResult()).longValue();
		return options.countByImageAsset(assetId) + exercises.countByImageAsset(assetId) + icons;
	}
}
