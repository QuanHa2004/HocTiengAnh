/**
 * Nhận diện định dạng ảnh và đọc kích thước từ vài byte đầu file.
 *
 * VÌ SAO KHÔNG TIN `file.type` HAY ĐUÔI FILE
 * Cả hai đều do trình duyệt gửi lên, tức là do người dùng kiểm soát. Đặt tên
 * "anh.png" cho một file HTML là đủ để qua mặt việc kiểm tra đuôi; khi file đó
 * được phục vụ từ cùng origin với ứng dụng, trình duyệt có thể chạy script
 * trong đó. Chỉ có nội dung thật của file mới đáng tin.
 *
 * Hàm này trả về null cho mọi thứ không phải ảnh thật — nên nó vừa là bộ xác
 * thực vừa là nơi lấy width/height cho bảng media_assets. Một phép đọc, hai
 * việc: không có kẽ hở giữa "đã kiểm tra" và "đã lưu".
 *
 * KHÔNG hỗ trợ SVG — xem chú thích ở src/app/api/admin/media/route.ts.
 */

export interface ImageMeta {
  mimeType: "image/png" | "image/jpeg" | "image/gif" | "image/webp";
  extension: "png" | "jpg" | "gif" | "webp";
  width: number;
  height: number;
}

export function readImageMeta(buffer: Buffer): ImageMeta | null {
  return readPng(buffer) ?? readJpeg(buffer) ?? readGif(buffer) ?? readWebp(buffer);
}

/* -------------------------------------------------------------------------- */

function readPng(b: Buffer): ImageMeta | null {
  // Chữ ký 8 byte, rồi khối IHDR bắt buộc phải là khối đầu tiên.
  if (b.length < 24) return null;
  if (b.readUInt32BE(0) !== 0x89504e47 || b.readUInt32BE(4) !== 0x0d0a1a0a) return null;
  if (b.toString("ascii", 12, 16) !== "IHDR") return null;

  return {
    mimeType: "image/png",
    extension: "png",
    width: b.readUInt32BE(16),
    height: b.readUInt32BE(20),
  };
}

function readGif(b: Buffer): ImageMeta | null {
  if (b.length < 10) return null;
  const magic = b.toString("ascii", 0, 6);
  if (magic !== "GIF87a" && magic !== "GIF89a") return null;

  // Logical screen descriptor: kích thước lưu little-endian.
  return {
    mimeType: "image/gif",
    extension: "gif",
    width: b.readUInt16LE(6),
    height: b.readUInt16LE(8),
  };
}

/**
 * JPEG không có kích thước ở đầu file: phải đi qua từng segment cho tới khi
 * gặp một Start Of Frame. Các segment khác (EXIF, bảng lượng tử hoá, chú thích)
 * có độ dài khác nhau nên phải nhảy đúng theo trường length của từng cái.
 */
function readJpeg(b: Buffer): ImageMeta | null {
  if (b.length < 4 || b.readUInt16BE(0) !== 0xffd8) return null;

  let offset = 2;
  while (offset + 9 < b.length) {
    if (b[offset] !== 0xff) return null; // lệch khung -> file hỏng hoặc không phải JPEG

    const marker = b[offset + 1];
    // Các marker SOF chứa kích thước ảnh. Bỏ qua C4 (bảng Huffman), C8 và CC
    // vì chúng không phải SOF dù nằm trong cùng dải.
    const isSof =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);

    if (isSof) {
      return {
        mimeType: "image/jpeg",
        extension: "jpg",
        height: b.readUInt16BE(offset + 5),
        width: b.readUInt16BE(offset + 7),
      };
    }

    const length = b.readUInt16BE(offset + 2);
    if (length < 2) return null;
    offset += 2 + length;
  }

  return null;
}

/**
 * WebP có ba biến thể, mỗi biến thể lưu kích thước một kiểu khác nhau.
 * Bỏ sót một biến thể thì ảnh vẫn lưu được nhưng width/height sai — nên xử lý
 * cả ba, và trả null nếu gặp biến thể lạ thay vì đoán bừa.
 */
function readWebp(b: Buffer): ImageMeta | null {
  if (b.length < 30) return null;
  if (b.toString("ascii", 0, 4) !== "RIFF" || b.toString("ascii", 8, 12) !== "WEBP") return null;

  const format = b.toString("ascii", 12, 16);
  const meta = { mimeType: "image/webp", extension: "webp" } as const;

  if (format === "VP8 ") {
    // Lossy: 3 byte frame tag, 3 byte start code, rồi kích thước 14 bit.
    if (b[23] !== 0x9d || b[24] !== 0x01 || b[25] !== 0x2a) return null;
    return { ...meta, width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
  }

  if (format === "VP8L") {
    // Lossless: 14 bit rộng và 14 bit cao, dồn trong 4 byte sau chữ ký 0x2f.
    if (b[20] !== 0x2f) return null;
    const bits = b.readUInt32LE(21);
    return {
      ...meta,
      width: (bits & 0x3fff) + 1,
      height: ((bits >> 14) & 0x3fff) + 1,
    };
  }

  if (format === "VP8X") {
    // Mở rộng (ảnh động, có alpha): kích thước canvas là số 24 bit.
    return {
      ...meta,
      width: (b[24] | (b[25] << 8) | (b[26] << 16)) + 1,
      height: (b[27] | (b[28] << 8) | (b[29] << 16)) + 1,
    };
  }

  return null;
}
