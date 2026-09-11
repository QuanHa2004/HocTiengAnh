package com.example.backend.media.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;

class ImageInspectorTest {

	private final ImageInspector inspector = new ImageInspector();

	private static byte[] encode(String format, int width, int height) throws IOException {
		BufferedImage image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
		ByteArrayOutputStream out = new ByteArrayOutputStream();
		ImageIO.write(image, format, out);
		return out.toByteArray();
	}

	@Test
	void readsRealImagesFromTheirBytes() throws IOException {
		assertThat(inspector.inspect(encode("png", 120, 80)))
				.hasValueSatisfying(m -> assertThat(m).extracting("mimeType", "width", "height")
						.containsExactly("image/png", 120, 80));
		assertThat(inspector.inspect(encode("jpg", 64, 48)))
				.hasValueSatisfying(m -> assertThat(m).extracting("mimeType", "width", "height")
						.containsExactly("image/jpeg", 64, 48));
		assertThat(inspector.inspect(encode("gif", 33, 44)))
				.hasValueSatisfying(m -> assertThat(m).extracting("extension", "width", "height")
						.containsExactly("gif", 33, 44));
	}

	/** Đổi tên file HTML thành .png không qua mặt được: định dạng xét theo nội dung. */
	@Test
	void rejectsSvgAndDisguisedFiles() {
		byte[] svg = "<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>"
				.getBytes(StandardCharsets.UTF_8);
		byte[] html = "<html><body><script>alert(document.cookie)</script></body></html>".getBytes(StandardCharsets.UTF_8);
		assertThat(inspector.inspect(svg)).isEmpty();
		assertThat(inspector.inspect(html)).isEmpty();
		assertThat(inspector.inspect(new byte[0])).isEmpty();
	}
}
