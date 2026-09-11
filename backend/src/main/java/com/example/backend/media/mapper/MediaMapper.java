package com.example.backend.media.mapper;

import com.example.backend.media.configuration.MediaProperties;
import com.example.backend.media.dto.MediaDto;
import com.example.backend.media.entity.MediaAsset;
import org.mapstruct.Context;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper
public interface MediaMapper {

	@Mapping(target = "url", expression = "java(properties.publicUrl(asset.getStorageKey()))")
	@Mapping(target = "isUpload", expression = "java(asset.isUpload())")
	MediaDto toDto(MediaAsset asset, @Context MediaProperties properties);
}
