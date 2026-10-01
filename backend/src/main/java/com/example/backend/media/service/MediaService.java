package com.example.backend.media.service;

import com.example.backend.media.MediaApi;
import com.example.backend.media.MediaUsageProbe;
import com.example.backend.media.configuration.MediaProperties;
import com.example.backend.media.dto.MediaDto;
import com.example.backend.media.dto.UploadResponse;
import com.example.backend.media.entity.MediaAsset;
import com.example.backend.media.entity.MediaKind;
import com.example.backend.media.mapper.MediaMapper;
import com.example.backend.media.repository.MediaAssetRepository;
import com.example.backend.media.service.ImageInspector.ImageMeta;
import com.example.backend.shared.exception.ApiException;
import com.example.backend.shared.util.Texts;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

@Slf4j
@Service
@RequiredArgsConstructor
public class MediaService implements MediaApi {

	/** Ảnh tối đa 2 MB — đủ cho một hình minh hoạ. */
	public static final long MAX_UPLOAD_BYTES = 2L * 1024 * 1024;

	/** Ảnh quá nhỏ thì vỡ trên màn hình lớn; quá to thì tốn băng thông vô ích. */
	private static final int MIN_DIMENSION = 32;
	private static final int MAX_DIMENSION = 4096;

	private static final List<MediaKind> IMAGE_KINDS = List.of(MediaKind.IMAGE, MediaKind.SVG);

	private final MediaAssetRepository assets;
	private final ImageInspector inspector;
	private final MediaMapper mapper;
	private final MediaProperties properties;
	private final List<MediaUsageProbe> usageProbes;

	@Transactional(readOnly = true)
	public List<MediaDto> list(String query) {
		String q = Texts.trimToNull(query);
		return assets.search(IMAGE_KINDS, q == null ? null : "%" + q + "%", Limit.of(200)).stream()
				.map(asset -> mapper.toDto(asset, properties))
				.toList();
	}

	/**
	 * Nhận một file, kiểm tra, ghi xuống đĩa và tạo hàng media_assets.
	 *
	 * 1. Tên file do server đặt từ mã băm nội dung; tên người dùng gửi lên bị bỏ
	 *    hoàn toàn. Một cái tên như {@code ../../../.env} mà dùng để ghép đường dẫn
	 *    thì ghi đè được file ngoài thư mục media — lấy mã băm làm tên khiến cả lớp
	 *    lỗi đó không tồn tại.
	 * 2. Khử trùng lặp bằng checksum: người soạn hay tải lại cùng một hình cho
	 *    nhiều câu; trùng thì trả về hàng cũ thay vì nhân bản file.
	 * 3. Định dạng xác định từ nội dung, không từ Content-Type hay đuôi file.
	 */
	@Transactional
	public UploadResponse upload(MultipartFile file, String rawAltText) {
		if (file == null) {
			throw ApiException.badRequest("Thieu truong 'file'");
		}
		if (file.isEmpty()) {
			throw ApiException.badRequest("File rong");
		}
		if (file.getSize() > MAX_UPLOAD_BYTES) {
			throw ApiException.badRequest("Anh toi da " + MAX_UPLOAD_BYTES / 1024 / 1024 + " MB (file nay "
					+ Math.round(file.getSize() / 1024.0) + " KB)");
		}

		byte[] content = readBytes(file);
		ImageMeta meta = inspector.inspect(content).orElseThrow(() -> ApiException.badRequest(
				"File khong phai anh PNG, JPEG, GIF hoac WebP hop le. Anh SVG khong duoc chap nhan."));

		if (meta.width() < MIN_DIMENSION || meta.height() < MIN_DIMENSION
				|| meta.width() > MAX_DIMENSION || meta.height() > MAX_DIMENSION) {
			throw ApiException.badRequest("Kich thuoc anh phai trong khoang " + MIN_DIMENSION + "-" + MAX_DIMENSION
					+ " px (anh nay " + meta.width() + "x" + meta.height() + ")");
		}

		String checksum = sha256(content);
		var existing = assets.findByChecksum(checksum);
		if (existing.isPresent()) {
			return new UploadResponse(mapper.toDto(existing.get(), properties), true);
		}

		String fileName = checksum + "." + meta.extension();
		Path target = uploadDir().resolve(fileName);
		writeFile(target, content);
		// Ghi được file mà transaction lỗi thì xoá file đi, nếu không thư mục sẽ
		// đầy dần những file không ai tham chiếu tới.
		afterRollback(() -> deleteQuietly(target));

		MediaAsset asset = new MediaAsset();
		asset.setKind(MediaKind.IMAGE);
		asset.setStorageKey(MediaAsset.UPLOAD_PREFIX + fileName);
		asset.setMimeType(meta.mimeType());
		asset.setBytes(content.length);
		asset.setWidth(meta.width());
		asset.setHeight(meta.height());
		asset.setAltText(Texts.truncate(Texts.trimToNull(rawAltText), 255));
		asset.setChecksum(checksum);
		assets.saveAndFlush(asset);

		return new UploadResponse(mapper.toDto(asset, properties), false);
	}

	/**
	 * Xoá một ảnh đã tải lên. Chặn nếu còn chỗ dùng (xem {@link MediaUsageProbe}).
	 *
	 * Ảnh có sẵn trong repo do migration seed (db/migration) khai báo thì không cho xoá: xoá hàng đi thì
	 * lần dựng database sau lại tạo lại, còn file thì mất.
	 */
	@Transactional
	public void delete(long assetId) {
		MediaAsset asset = assets.findById(assetId).orElseThrow(() -> ApiException.notFound("Khong tim thay anh"));

		if (!asset.isUpload()) {
			throw ApiException.conflict("Chi xoa duoc anh da tai len, khong xoa duoc anh co san");
		}

		long used = usageProbes.stream().mapToLong(probe -> probe.countUsages(assetId)).sum();
		if (used > 0) {
			throw ApiException.conflict("Anh dang duoc dung trong cau hoi. Hay doi anh khac truoc khi xoa.");
		}

		assets.delete(asset);

		// Xoá hàng trước, file sau (sau commit): xoá file lỗi thì chỉ còn một file
		// thừa nằm im; làm ngược lại thì database trỏ tới file không tồn tại.
		Path file = properties.storageDir().resolve(asset.getStorageKey()).normalize();
		afterCommit(() -> deleteQuietly(file));
	}

	@Override
	@Transactional(readOnly = true)
	public Map<Long, String> urlsByIds(Collection<Long> ids) {
		if (ids.isEmpty()) {
			return Map.of();
		}
		return assets.findAllById(new HashSet<>(ids)).stream()
				.collect(Collectors.toMap(MediaAsset::getId, a -> properties.publicUrl(a.getStorageKey())));
	}

	@Override
	@Transactional(readOnly = true)
	public Set<Long> existingImageIds(Collection<Long> ids) {
		if (ids.isEmpty()) {
			return Set.of();
		}
		return new HashSet<>(assets.findIdsByKind(new HashSet<>(ids), IMAGE_KINDS));
	}

	private Path uploadDir() {
		return properties.storageDir().resolve("upload");
	}

	private static byte[] readBytes(MultipartFile file) {
		try {
			return file.getBytes();
		} catch (IOException exception) {
			throw ApiException.badRequest("Khong doc duoc du lieu form");
		}
	}

	private static void writeFile(Path target, byte[] content) {
		try {
			Files.createDirectories(target.getParent());
			Files.write(target, content);
		} catch (IOException exception) {
			throw new UncheckedIOException(exception);
		}
	}

	private static void deleteQuietly(Path file) {
		try {
			Files.deleteIfExists(file);
		} catch (IOException exception) {
			log.warn("[media] khong xoa duoc file {}", file, exception);
		}
	}

	private static void afterCommit(Runnable action) {
		TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
			@Override
			public void afterCommit() {
				action.run();
			}
		});
	}

	private static void afterRollback(Runnable action) {
		TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
			@Override
			public void afterCompletion(int status) {
				if (status == STATUS_ROLLED_BACK) {
					action.run();
				}
			}
		});
	}

	private static String sha256(byte[] content) {
		try {
			return java.util.HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(content));
		} catch (NoSuchAlgorithmException exception) {
			throw new IllegalStateException(exception);
		}
	}
}
