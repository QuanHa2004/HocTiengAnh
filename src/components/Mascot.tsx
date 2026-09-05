type Mood = "happy" | "cheer" | "sad" | "think";

/**
 * Linh vật cú vẽ bằng SVG inline.
 *
 * Bốn biểu cảm dùng chung một thân, chỉ đổi mắt và miệng — nhờ vậy nhân vật
 * "phản ứng" theo kết quả trả lời mà không cần tải thêm ảnh nào.
 */
export function Mascot({
  mood = "happy",
  size = 96,
  className = "",
}: {
  mood?: Mood;
  size?: number;
  className?: string;
}) {
  const eyeY = mood === "sad" ? 40 : 38;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      className={className}
      role="img"
      aria-label="Linh vat cu"
    >
      {/* thân */}
      <ellipse cx="50" cy="62" rx="30" ry="30" fill="var(--primary)" />
      <ellipse cx="50" cy="68" rx="20" ry="21" fill="var(--primary-soft)" />

      {/* chùm lông đầu */}
      <path d="M32 34c-3-8 1-15 6-17-1 5 1 9 4 11Z" fill="var(--primary-dark)" />
      <path d="M68 34c3-8-1-15-6-17 1 5-1 9-4 11Z" fill="var(--primary-dark)" />

      {/* đầu */}
      <ellipse cx="50" cy="38" rx="28" ry="26" fill="var(--primary)" />

      {/* hốc mắt */}
      <circle cx="39" cy={eyeY} r="12" fill="#ffffff" />
      <circle cx="61" cy={eyeY} r="12" fill="#ffffff" />

      {mood === "sad" ? (
        <>
          <circle cx="39" cy={eyeY + 2} r="5" fill="#2e3d47" />
          <circle cx="61" cy={eyeY + 2} r="5" fill="#2e3d47" />
          <path d="M31 30c3-3 8-4 12-2M57 28c4-2 9-1 12 2" stroke="var(--primary-dark)" strokeWidth="3" strokeLinecap="round" />
        </>
      ) : mood === "think" ? (
        <>
          <circle cx="41" cy={eyeY} r="5" fill="#2e3d47" />
          <circle cx="63" cy={eyeY} r="5" fill="#2e3d47" />
          <path d="M30 27c4-2 9-2 13 1" stroke="var(--primary-dark)" strokeWidth="3" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="39" cy={eyeY} r="6" fill="#2e3d47" />
          <circle cx="61" cy={eyeY} r="6" fill="#2e3d47" />
          <circle cx="41" cy={eyeY - 2} r="2" fill="#ffffff" />
          <circle cx="63" cy={eyeY - 2} r="2" fill="#ffffff" />
        </>
      )}

      {/* mỏ */}
      {mood === "sad" ? (
        <path d="M50 50l-6 5h12l-6-5Z" fill="var(--xp)" />
      ) : (
        <path d="M50 48l-7 6h14l-7-6Z" fill="var(--xp)" />
      )}

      {/* cánh */}
      <ellipse
        cx={mood === "cheer" ? 20 : 22}
        cy={mood === "cheer" ? 52 : 64}
        rx="7"
        ry={mood === "cheer" ? 14 : 12}
        fill="var(--primary-dark)"
        transform={mood === "cheer" ? "rotate(-25 20 52)" : undefined}
      />
      <ellipse
        cx={mood === "cheer" ? 80 : 78}
        cy={mood === "cheer" ? 52 : 64}
        rx="7"
        ry={mood === "cheer" ? 14 : 12}
        fill="var(--primary-dark)"
        transform={mood === "cheer" ? "rotate(25 80 52)" : undefined}
      />

      {/* chân */}
      <path d="M42 90v4M58 90v4" stroke="var(--xp)" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
