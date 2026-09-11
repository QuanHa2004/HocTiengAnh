package com.example.backend.shared.util;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * PRNG có hạt giống (mulberry32) — cùng hạt giống luôn cho cùng dãy số.
 *
 * Dùng để xáo lựa chọn theo cặp (phiên, câu hỏi) và bốc câu cho bài luyện tập
 * theo id phiên: người học tải lại trang giữa bài thì thứ tự thẻ và danh sách câu
 * vẫn y như cũ, không cần lưu thêm bảng nào.
 */
public final class SeededRandom {

	private int state;

	public SeededRandom(int seed) {
		this.state = seed;
	}

	public double next() {
		state += 0x6d2b79f5;
		int t = state;
		t = (t ^ (t >>> 15)) * (1 | t);
		t = (t + ((t ^ (t >>> 7)) * (61 | t))) ^ t;
		return Integer.toUnsignedLong(t ^ (t >>> 14)) / 4294967296.0;
	}

	/** Fisher–Yates trên bản sao, không đụng vào danh sách gốc. */
	public static <T> List<T> shuffle(List<T> items, int seed) {
		SeededRandom random = new SeededRandom(seed);
		List<T> out = new ArrayList<>(items);
		for (int i = out.size() - 1; i > 0; i--) {
			int j = (int) Math.floor(random.next() * (i + 1));
			Collections.swap(out, i, j);
		}
		return out;
	}

	/** Bốc n phần tử theo hạt giống. */
	public static <T> List<T> pick(List<T> items, int n, int seed) {
		List<T> shuffled = shuffle(items, seed);
		return shuffled.subList(0, Math.min(n, shuffled.size()));
	}

	/** Hạt giống ổn định theo phiên + câu hỏi. */
	public static int seedFor(long sessionId, long exerciseId) {
		return (int) (sessionId * 2654435761L + exerciseId * 40503L);
	}
}
