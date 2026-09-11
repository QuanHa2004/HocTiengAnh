package com.example.backend.shared.util;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;

class SeededRandomTest {

	/** Giá trị tham chiếu lấy từ bản mulberry32 bằng JavaScript của phiên bản cũ. */
	@Test
	void matchesTheJavaScriptImplementation() {
		assertThat(SeededRandom.shuffle(List.of(1, 2, 3, 4, 5, 6, 7, 8, 9, 10), 42))
				.containsExactly(1, 8, 4, 6, 3, 2, 9, 10, 5, 7);
	}

	@Test
	void seedsBySessionAndExercise() {
		int seed = SeededRandom.seedFor(123, 45);
		assertThat(seed).isEqualTo(79906742);
		assertThat(SeededRandom.shuffle(List.of("a", "b", "c", "d", "e"), seed)).containsExactly("b", "c", "d", "a", "e");
	}

	@Test
	void pickIsStableAndBounded() {
		List<Integer> pool = List.of(10, 20, 30, 40, 50);
		assertThat(SeededRandom.pick(pool, 3, 7)).hasSize(3).isEqualTo(SeededRandom.pick(pool, 3, 7));
		assertThat(SeededRandom.pick(pool, 99, 7)).hasSize(5);
	}
}
