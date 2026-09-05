"use client";

import { SpeakerIcon } from "@/components/Icons";
import { speak } from "@/lib/client/sound";

/**
 * Nút phát âm.
 *
 * Dùng Web Speech API của trình duyệt thay vì file mp3: không cần thu âm, không
 * cần lưu trữ, và đọc được bất kỳ từ nào biên tập viên thêm vào sau này. Nếu
 * trình duyệt không hỗ trợ thì hàm speak() lặng lẽ không làm gì.
 */
export function SpeakButton({
  text,
  size = "md",
  className = "",
}: {
  text: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const box = size === "sm" ? "size-8" : "size-10";
  const icon = size === "sm" ? 16 : 20;

  return (
    <button
      type="button"
      aria-label={`Nghe phát âm: ${text}`}
      onClick={(event) => {
        event.stopPropagation();
        speak(text);
      }}
      className={`${box} grid shrink-0 place-items-center rounded-xl bg-info-soft text-info transition-colors hover:brightness-95 ${className}`}
    >
      <SpeakerIcon width={icon} height={icon} />
    </button>
  );
}
