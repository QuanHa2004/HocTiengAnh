package com.example.backend.media.repository;

import com.example.backend.media.entity.MediaAsset;
import com.example.backend.media.entity.MediaKind;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MediaAssetRepository extends JpaRepository<MediaAsset, Long> {

	Optional<MediaAsset> findByChecksum(String checksum);

	@Query("""
			select m from MediaAsset m
			 where m.kind in :kinds
			   and (:pattern is null or m.storageKey like :pattern or m.altText like :pattern)
			 order by m.id desc
			""")
	List<MediaAsset> search(
			@Param("kinds") Collection<MediaKind> kinds,
			@Param("pattern") String pattern,
			Limit limit);

	@Query("select m.id from MediaAsset m where m.id in :ids and m.kind in :kinds")
	List<Long> findIdsByKind(@Param("ids") Collection<Long> ids, @Param("kinds") Collection<MediaKind> kinds);
}
