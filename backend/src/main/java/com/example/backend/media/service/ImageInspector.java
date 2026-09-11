package com.example.backend.media.service;

import java.nio.charset.StandardCharsets;
import java.util.Optional;
import org.springframework.stereotype.Component;

/**
 * Nhận diện định dạng ảnh và đọc kích thước từ vài byte đầu file.
 *
 * VÌ SAO KHÔNG TIN Content-Type HAY ĐUÔI FILE
 * Cả hai đều do trình duyệt gửi lên, tức là do người dùng kiểm soát. Đặt tên
 * "anh.png" cho một file HTML là đủ qua mặt việc kiểm tra đuôi; khi file đó được
 * phục vụ từ cùng origin với ứng dụng, trình duyệt có thể chạy script trong đó.
 * Chỉ nội dung thật của file mới đáng tin.
 *
 * Trả về rỗng cho mọi thứ không phải ảnh thật — nên đây vừa là bộ xác thực vừa là
 * nơi lấy width/height. Một phép đọc, hai việc: không có kẽ hở giữa "đã kiểm tra"
 * và "đã lưu".
 *
 * KHÔNG hỗ trợ SVG: SVG là XML và chạy được {@code <script>}.
 */
@Component
public class ImageInspector {

	public record ImageMeta(String mimeType, String extension, int width, int height) {
	}

	public Optional<ImageMeta> inspect(byte[] b) {
		ImageMeta meta = readPng(b);
		if (meta == null) {
			meta = readJpeg(b);
		}
		if (meta == null) {
			meta = readGif(b);
		}
		if (meta == null) {
			meta = readWebp(b);
		}
		return Optional.ofNullable(meta);
	}

	/** Chữ ký 8 byte, rồi khối IHDR bắt buộc phải là khối đầu tiên. */
	private static ImageMeta readPng(byte[] b) {
		if (b.length < 24) {
			return null;
		}
		if (u32be(b, 0) != 0x89504e47L || u32be(b, 4) != 0x0d0a1a0aL || !ascii(b, 12, 16).equals("IHDR")) {
			return null;
		}
		return new ImageMeta("image/png", "png", (int) u32be(b, 16), (int) u32be(b, 20));
	}

	/** Logical screen descriptor: kích thước lưu little-endian. */
	private static ImageMeta readGif(byte[] b) {
		if (b.length < 10) {
			return null;
		}
		String magic = ascii(b, 0, 6);
		if (!magic.equals("GIF87a") && !magic.equals("GIF89a")) {
			return null;
		}
		return new ImageMeta("image/gif", "gif", u16le(b, 6), u16le(b, 8));
	}

	/**
	 * JPEG không có kích thước ở đầu file: phải đi qua từng segment tới khi gặp
	 * Start Of Frame. Các segment khác (EXIF, bảng lượng tử hoá) dài ngắn khác nhau
	 * nên phải nhảy đúng theo trường length của từng cái.
	 */
	private static ImageMeta readJpeg(byte[] b) {
		if (b.length < 4 || u16be(b, 0) != 0xffd8) {
			return null;
		}
		int offset = 2;
		while (offset + 9 < b.length) {
			if ((b[offset] & 0xff) != 0xff) {
				return null; // lệch khung -> file hỏng hoặc không phải JPEG
			}
			int marker = b[offset + 1] & 0xff;
			// Các marker SOF chứa kích thước ảnh. Bỏ qua C4 (bảng Huffman), C8 và CC
			// vì chúng không phải SOF dù nằm trong cùng dải.
			boolean isSof = (marker >= 0xc0 && marker <= 0xc3)
					|| (marker >= 0xc5 && marker <= 0xc7)
					|| (marker >= 0xc9 && marker <= 0xcb)
					|| (marker >= 0xcd && marker <= 0xcf);
			if (isSof) {
				return new ImageMeta("image/jpeg", "jpg", u16be(b, offset + 7), u16be(b, offset + 5));
			}
			int length = u16be(b, offset + 2);
			if (length < 2) {
				return null;
			}
			offset += 2 + length;
		}
		return null;
	}

	/**
	 * WebP có ba biến thể, mỗi biến thể lưu kích thước một kiểu. Gặp biến thể lạ
	 * thì trả rỗng thay vì đoán bừa.
	 */
	private static ImageMeta readWebp(byte[] b) {
		if (b.length < 30 || !ascii(b, 0, 4).equals("RIFF") || !ascii(b, 8, 12).equals("WEBP")) {
			return null;
		}
		String format = ascii(b, 12, 16);
		switch (format) {
			case "VP8 " -> {
				// Lossy: 3 byte frame tag, 3 byte start code, rồi kích thước 14 bit.
				if ((b[23] & 0xff) != 0x9d || (b[24] & 0xff) != 0x01 || (b[25] & 0xff) != 0x2a) {
					return null;
				}
				return new ImageMeta("image/webp", "webp", u16le(b, 26) & 0x3fff, u16le(b, 28) & 0x3fff);
			}
			case "VP8L" -> {
				// Lossless: 14 bit rộng và 14 bit cao, dồn trong 4 byte sau chữ ký 0x2f.
				if ((b[20] & 0xff) != 0x2f) {
					return null;
				}
				long bits = u32le(b, 21);
				return new ImageMeta("image/webp", "webp", (int) (bits & 0x3fff) + 1, (int) ((bits >> 14) & 0x3fff) + 1);
			}
			case "VP8X" -> {
				// Mở rộng (ảnh động, có alpha): kích thước canvas là số 24 bit.
				int width = (b[24] & 0xff) | ((b[25] & 0xff) << 8) | ((b[26] & 0xff) << 16);
				int height = (b[27] & 0xff) | ((b[28] & 0xff) << 8) | ((b[29] & 0xff) << 16);
				return new ImageMeta("image/webp", "webp", width + 1, height + 1);
			}
			default -> {
				return null;
			}
		}
	}

	private static String ascii(byte[] b, int from, int to) {
		return new String(b, from, to - from, StandardCharsets.US_ASCII);
	}

	private static int u16be(byte[] b, int i) {
		return ((b[i] & 0xff) << 8) | (b[i + 1] & 0xff);
	}

	private static int u16le(byte[] b, int i) {
		return (b[i] & 0xff) | ((b[i + 1] & 0xff) << 8);
	}

	private static long u32be(byte[] b, int i) {
		return ((long) (b[i] & 0xff) << 24) | ((b[i + 1] & 0xff) << 16) | ((b[i + 2] & 0xff) << 8) | (b[i + 3] & 0xff);
	}

	private static long u32le(byte[] b, int i) {
		return (b[i] & 0xff) | ((b[i + 1] & 0xff) << 8) | ((b[i + 2] & 0xff) << 16) | ((long) (b[i + 3] & 0xff) << 24);
	}
}
