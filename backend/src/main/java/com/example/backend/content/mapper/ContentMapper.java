package com.example.backend.content.mapper;

import com.example.backend.content.ContentModels.CatalogCourse;
import com.example.backend.content.ContentModels.CourseInfo;
import com.example.backend.content.ContentModels.LessonInfo;
import com.example.backend.content.ContentModels.PathNode;
import com.example.backend.content.ContentModels.UnitInfo;
import com.example.backend.content.LessonType;
import com.example.backend.content.repository.CourseRepository.CatalogRow;
import com.example.backend.content.repository.CourseRepository.CourseInfoRow;
import com.example.backend.content.repository.LearningPathRepository.PathRow;
import com.example.backend.content.repository.LessonRepository.LessonInfoRow;
import com.example.backend.content.repository.UnitRepository.UnitInfoRow;
import com.example.backend.shared.persistence.CodedEnum;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

/** Projection của native query -> bản ghi chỉ-đọc của ContentApi. */
@Mapper
public interface ContentMapper {

	@Mapping(target = "flag", source = "learnFlag")
	CatalogCourse toCatalogCourse(CatalogRow row);

	@Mapping(target = "published", expression = "java(\"published\".equals(row.getStatus()))")
	CourseInfo toCourseInfo(CourseInfoRow row);

	@Mapping(target = "sectionPosition", source = "sectionPos")
	@Mapping(target = "unitPosition", source = "unitPos")
	@Mapping(target = "lessonPosition", source = "lessonPos")
	PathNode toPathNode(PathRow row);

	LessonInfo toLessonInfo(LessonInfoRow row);

	UnitInfo toUnitInfo(UnitInfoRow row);

	default LessonType toLessonType(String code) {
		return CodedEnum.fromCode(LessonType.class, code);
	}

	default int toInt(Long value) {
		return value == null ? 0 : value.intValue();
	}
}
