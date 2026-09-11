package com.example.backend.content.mapper;

import com.example.backend.content.LessonType;
import com.example.backend.content.dto.CourseAdminDtos.AdminCourseDto;
import com.example.backend.content.dto.CourseAdminDtos.LanguageDto;
import com.example.backend.content.dto.CourseAdminDtos.TreeCourse;
import com.example.backend.content.dto.ExerciseAdminDtos.ExerciseSummary;
import com.example.backend.content.dto.StructureDtos.AttachedExercise;
import com.example.backend.content.dto.StructureDtos.LessonDetail;
import com.example.backend.content.entity.Course;
import com.example.backend.content.entity.CourseStatus;
import com.example.backend.content.entity.Language;
import com.example.backend.content.repository.CourseRepository.AdminCourseRow;
import com.example.backend.content.repository.ExerciseRepository.ExerciseSummaryRow;
import com.example.backend.content.repository.LessonExerciseRepository.AttachedRow;
import com.example.backend.content.repository.LessonRepository.LessonInfoRow;
import com.example.backend.shared.persistence.CodedEnum;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

/** Entity / projection -> DTO của khu quản trị. */
@Mapper
public interface AdminContentMapper {

	AdminCourseDto toDto(AdminCourseRow row);

	@Mapping(target = "name", source = "nativeName")
	@Mapping(target = "flag", source = "flagEmoji")
	LanguageDto toDto(Language language);

	TreeCourse toTreeCourse(Course course);

	@Mapping(target = "isActive", source = "active")
	ExerciseSummary toDto(ExerciseSummaryRow row);

	@Mapping(target = "isActive", source = "active")
	AttachedExercise toDto(AttachedRow row);

	@Mapping(target = "isPublished", source = "published")
	LessonDetail toLessonDetail(LessonInfoRow row);

	default String statusCode(CourseStatus status) {
		return status == null ? null : status.code();
	}

	default LessonType toLessonType(String code) {
		return CodedEnum.fromCode(LessonType.class, code);
	}
}
