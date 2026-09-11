package com.example.backend.learning.service;

import com.example.backend.learning.dto.StatsDtos.HeartsState;
import com.example.backend.learning.entity.UserStats;
import com.example.backend.learning.repository.UserStatsRepository;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Tim: mất, hồi, và chỉ số hiển thị.
 *
 * KHÔNG có cron nào cộng tim cho ai. Tim được tính LƯỜI tại thời điểm đọc:
 * <pre>
 *   số tim hồi = FLOOR((bây giờ - hearts_updated_at) / regen_seconds)
 *   hearts     = MIN(max_hearts, hearts + số tim hồi)
 * </pre>
 * Chi phí O(1) cho người đang hoạt động, bằng 0 cho người không hoạt động — một
 * job quét toàn bộ người dùng mỗi 30 phút sẽ tốn kém mà không phục vụ ai.
 */
@Service
@RequiredArgsConstructor
public class HeartService {

	private final UserStatsRepository statsRepository;
	private final GameConfigService config;
	private final Clock clock;

	/**
	 * Áp số tim đã hồi lên một hàng user_stats ĐÃ KHOÁ. Gọi trước mọi thao tác
	 * đọc/ghi liên quan tới tim.
	 *
	 * Hai chi tiết dễ sai:
	 * <ul>
	 *   <li>Phần dư thời gian được GIỮ LẠI: mốc được đẩy lên đúng regen x chu kỳ,
	 *       không phải về "bây giờ" — nếu không, người chờ 29 phút rồi mở app sẽ
	 *       mất sạch tiến độ hồi tim đó.</li>
	 *   <li>Hồi tới đầy thì mốc mới đặt về "bây giờ": đồng hồ hồi tim chỉ chạy lại
	 *       từ lần mất tim kế tiếp.</li>
	 * </ul>
	 */
	void applyRegen(UserStats stats) {
		if (stats.getHearts() >= stats.getMaxHearts()) {
			return;
		}
		int interval = config.hearts().regenSeconds();
		Instant now = clock.instant();
		long elapsed = Math.max(0, Duration.between(stats.getHeartsUpdatedAt(), now).toSeconds());
		long regen = elapsed / interval;
		if (regen <= 0) {
			return;
		}
		if (stats.getHearts() + regen >= stats.getMaxHearts()) {
			stats.setHeartsUpdatedAt(now);
			stats.setHearts(stats.getMaxHearts());
		} else {
			stats.setHeartsUpdatedAt(stats.getHeartsUpdatedAt().plusSeconds(regen * interval));
			stats.setHearts((int) (stats.getHearts() + regen));
		}
	}

	/** Trạng thái tim kèm đếm ngược — hàng phải vừa được applyRegen. */
	HeartsState state(UserStats stats) {
		if (stats.getHearts() >= stats.getMaxHearts()) {
			return new HeartsState(stats.getHearts(), stats.getMaxHearts(), null, null);
		}
		// applyRegen đã dồn mốc tới lần hồi gần nhất, nên tim kế tiếp luôn là mốc đó
		// cộng đúng một chu kỳ.
		Instant nextAt = stats.getHeartsUpdatedAt().plusSeconds(config.hearts().regenSeconds());
		long remaining = Math.max(0, Duration.between(clock.instant(), nextAt).toSeconds());
		return new HeartsState(stats.getHearts(), stats.getMaxHearts(), remaining, nextAt.toString());
	}

	/** Trừ 1 tim khi trả lời sai. Trả về số tim còn lại (0 nếu đã hết từ trước). */
	int loseHeart(UserStats stats) {
		applyRegen(stats);
		if (stats.getHearts() == 0) {
			return 0;
		}
		// Đang đầy tim thì đây là lúc bắt đầu đếm giờ hồi.
		if (stats.getHearts() == stats.getMaxHearts()) {
			stats.setHeartsUpdatedAt(clock.instant());
		}
		stats.setHearts(stats.getHearts() - 1);
		return stats.getHearts();
	}

	/** +1 tim (bài luyện tập). */
	void restoreOne(UserStats stats) {
		applyRegen(stats);
		if (stats.getHearts() + 1 >= stats.getMaxHearts()) {
			stats.setHeartsUpdatedAt(clock.instant());
		}
		stats.setHearts(Math.min(stats.getMaxHearts(), stats.getHearts() + 1));
	}

	/** Đồng bộ tim và trả trạng thái hiện tại. */
	@Transactional
	public HeartsState currentState(long userId) {
		return statsRepository.findForUpdate(userId)
				.map(stats -> {
					applyRegen(stats);
					return state(stats);
				})
				.orElse(new HeartsState(0, 0, null, null));
	}
}
