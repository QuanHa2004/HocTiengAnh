package com.example.backend.content.service;

import com.example.backend.content.ContentApi;
import com.example.backend.content.ContentModels.CatalogCourse;
import com.example.backend.content.ContentModels.CourseInfo;
import com.example.backend.content.ContentModels.ExerciseRecord;
import com.example.backend.content.ContentModels.LessonInfo;
import com.example.backend.content.ContentModels.OptionRecord;
import com.example.backend.content.ContentModels.PathNode;
import com.example.backend.content.ContentModels.PathPosition;
import com.example.backend.content.ContentModels.UnitInfo;
import com.example.backend.content.entity.Exercise;
import com.example.backend.content.entity.ExerciseOption;
import com.example.backend.content.mapper.ContentMapper;
import com.example.backend.content.repository.CourseRepository;
import com.example.backend.content.repository.ExerciseOptionRepository;
import com.example.backend.content.repository.ExerciseRepository;
import com.example.backend.content.repository.LearningPathRepository;
import com.example.backend.content.repository.LessonExerciseRepository;
import com.example.backend.content.repository.LessonRepository;
import com.example.backend.content.repository.UnitRepository;
import com.example.backend.media.MediaApi;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.JacksonException;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
class ContentQueryService implements ContentApi {

	private final CourseRepository courses;
	private final UnitRepository units;
	private final LessonRepository lessons;
	private final LearningPathRepository paths;
	private final LessonExerciseRepository lessonExercises;
	private final ExerciseRepository exercises;
	private final ExerciseOptionRepository options;
	private final ContentMapper mapper;
	private final MediaApi media;
	private final ObjectMapper objectMapper;

	@Override
	public List<CatalogCourse> publishedCourses() {
		return courses.publishedCatalog().stream().map(mapper::toCatalogCourse).toList();
	}

	@Override
	public Optional<CourseInfo> findCourse(int courseId) {
		return courses.findInfo(courseId).map(mapper::toCourseInfo);
	}

	@Override
	public List<PathNode> learningPath(int courseId) {
		return paths.findByCourse(courseId).stream().map(mapper::toPathNode).toList();
	}

	@Override
	public Optional<PathPosition> pathPosition(int lessonId) {
		return paths.findPosition(lessonId)
				.map(row -> new PathPosition(row.getCourseId(), row.getPathIndex().intValue()));
	}

	@Override
	public Optional<Integer> lessonAtPathIndex(int courseId, int pathIndex) {
		return paths.findLessonAt(courseId, pathIndex);
	}

	@Override
	public Optional<LessonInfo> findLesson(int lessonId) {
		return lessons.findInfo(lessonId).map(mapper::toLessonInfo);
	}

	@Override
	public Optional<LessonInfo> findPlayableLesson(int lessonId) {
		return lessons.findInfo(lessonId)
				.filter(row -> Boolean.TRUE.equals(row.getPublished()) && "published".equals(row.getCourseStatus()))
				.map(mapper::toLessonInfo);
	}

	@Override
	public Map<Integer, LessonInfo> lessonsByIds(Collection<Integer> lessonIds) {
		if (lessonIds.isEmpty()) {
			return Map.of();
		}
		return lessons.findInfos(new HashSet<>(lessonIds)).stream()
				.map(mapper::toLessonInfo)
				.collect(Collectors.toMap(LessonInfo::id, Function.identity()));
	}

	@Override
	public Optional<UnitInfo> findPublishedUnit(int unitId) {
		return units.findPublishedInfo(unitId).map(mapper::toUnitInfo);
	}

	@Override
	public List<LessonInfo> publishedLessonsOfUnit(int unitId) {
		return lessons.findPublishedInfosOfUnit(unitId).stream().map(mapper::toLessonInfo).toList();
	}

	@Override
	public List<Long> lessonExerciseIds(int lessonId, int limit) {
		return lessonExercises.findActiveExerciseIds(lessonId, limit);
	}

	@Override
	public boolean lessonContainsExercise(int lessonId, long exerciseId) {
		return lessonExercises.existsInLessons(List.of(lessonId), exerciseId);
	}

	@Override
	public List<Long> activeExerciseIdsOfLessons(int courseId, Collection<Integer> lessonIds) {
		return lessonIds.isEmpty() ? List.of() : lessonExercises.findActiveExerciseIdsOfLessons(courseId, lessonIds);
	}

	@Override
	public boolean lessonsContainExercise(Collection<Integer> lessonIds, long exerciseId) {
		return !lessonIds.isEmpty() && lessonExercises.existsInLessons(lessonIds, exerciseId);
	}

	/**
	 * Hai truy vấn cho cả danh sách (câu hỏi + toàn bộ lựa chọn) và một lần hỏi
	 * module media cho mọi đường dẫn ảnh/audio — không N+1.
	 */
	@Override
	public Map<Long, ExerciseRecord> loadActiveExercises(Collection<Long> exerciseIds) {
		if (exerciseIds.isEmpty()) {
			return Map.of();
		}
		List<Exercise> rows = exercises.findByIdInAndActiveTrue(new HashSet<>(exerciseIds));
		List<Long> ids = rows.stream().map(Exercise::getId).toList();
		Map<Long, List<ExerciseOption>> optionsByExercise = ids.isEmpty()
				? Map.of()
				: options.findByExerciseIdInOrderByExerciseIdAscPositionAsc(ids).stream()
						.collect(Collectors.groupingBy(ExerciseOption::getExerciseId, LinkedHashMap::new,
								Collectors.toList()));

		Set<Long> assetIds = Stream.concat(
						rows.stream().flatMap(e -> Stream.of(e.getAudioAssetId(), e.getImageAssetId())),
						optionsByExercise.values().stream().flatMap(List::stream)
								.flatMap(o -> Stream.of(o.getImageAssetId(), o.getAudioAssetId())))
				.filter(Objects::nonNull)
				.collect(Collectors.toSet());
		Map<Long, String> urls = media.urlsByIds(assetIds);

		Map<Long, ExerciseRecord> result = new LinkedHashMap<>();
		for (Exercise e : rows) {
			List<OptionRecord> opts = new ArrayList<>();
			for (ExerciseOption o : optionsByExercise.getOrDefault(e.getId(), List.of())) {
				opts.add(new OptionRecord(o.getId(), o.getPosition(), o.getRole(), o.getPairKey(), o.getLabel(),
						o.getSublabel(), o.isCorrect(), url(urls, o.getImageAssetId()), url(urls, o.getAudioAssetId())));
			}
			result.put(e.getId(), new ExerciseRecord(e.getId(), e.getType(), e.getPromptText(),
					e.getPromptTranslation(), e.getInstruction(), e.getCorrectAnswer(),
					parseStringList(e.getAnswerAlternatives()), e.getGrader(), e.getExplanation(),
					blankIndex(e.getConfig()), url(urls, e.getAudioAssetId()), url(urls, e.getImageAssetId()),
					List.copyOf(opts)));
		}
		return result;
	}

	private static String url(Map<Long, String> urls, Long assetId) {
		return assetId == null ? null : urls.get(assetId);
	}

	private List<String> parseStringList(String json) {
		if (json == null || json.isBlank()) {
			return List.of();
		}
		try {
			return objectMapper.readValue(json, new TypeReference<List<String>>() {
			});
		} catch (JacksonException exception) {
			return List.of();
		}
	}

	private Integer blankIndex(String config) {
		if (config == null || config.isBlank()) {
			return null;
		}
		try {
			JsonNode node = objectMapper.readTree(config).get("blankIndex");
			return node != null && node.isInt() ? node.intValue() : null;
		} catch (JacksonException exception) {
			return null;
		}
	}
}
