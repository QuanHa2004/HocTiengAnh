package com.example.backend.media;

import java.util.Collection;
import java.util.Map;
import java.util.Set;

/** Những gì module khác được hỏi về media. */
public interface MediaApi {

	/** Đường dẫn công khai của từng ảnh/audio. Id không tồn tại thì không có trong map. */
	Map<Long, String> urlsByIds(Collection<Long> ids);

	/** Trong số id truyền vào, những id nào là ảnh có thật. */
	Set<Long> existingImageIds(Collection<Long> ids);
}
