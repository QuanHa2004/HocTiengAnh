/**
 * Âm thanh phản hồi tổng hợp bằng Web Audio API.
 *
 * Không dùng file mp3: hai tiếng này chỉ là vài nốt sine ngắn, tự sinh thì
 * không tốn request nào, không có độ trễ tải, và không phụ thuộc asset.
 */
let ctx: AudioContext | null = null;
let enabled = true;

function context(): AudioContext | null {
  if (typeof window === "undefined") return null;
  // AudioContext chỉ được tạo sau một thao tác của người dùng, nếu không trình
  // duyệt sẽ chặn và log cảnh báo.
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function setSoundEnabled(value: boolean) {
  enabled = value;
}

function tone(freq: number, start: number, duration: number, gain = 0.16) {
  const audio = context();
  if (!audio) return;

  const osc = audio.createOscillator();
  const vol = audio.createGain();
  const at = audio.currentTime + start;

  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, at);

  // Bao hình âm lượng: lên nhanh rồi tắt dần, tránh tiếng "cạch" khi cắt đột ngột
  vol.gain.setValueAtTime(0, at);
  vol.gain.linearRampToValueAtTime(gain, at + 0.012);
  vol.gain.exponentialRampToValueAtTime(0.0001, at + duration);

  osc.connect(vol).connect(audio.destination);
  osc.start(at);
  osc.stop(at + duration + 0.02);
}

/** Tiếng "ding" hai nốt đi lên khi trả lời đúng. */
export function playCorrect() {
  if (!enabled) return;
  tone(784, 0, 0.16);
  tone(1175, 0.09, 0.22);
}

/** Tiếng trầm đi xuống khi trả lời sai — đủ rõ nhưng không chói tai. */
export function playWrong() {
  if (!enabled) return;
  tone(196, 0, 0.2, 0.2);
  tone(147, 0.1, 0.3, 0.2);
}

/** Chuỗi nốt vui khi hoàn thành bài. */
export function playFinish() {
  if (!enabled) return;
  [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.3, 0.14));
}

/** Đọc to một từ/câu tiếng Anh bằng giọng có sẵn của trình duyệt. */
export function speak(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  utterance.rate = 0.9;
  window.speechSynthesis.speak(utterance);
}
