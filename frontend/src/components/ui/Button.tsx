import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "info" | "danger" | "ghost" | "outline";
type Size = "sm" | "md" | "lg";

/**
 * Nút bấm kiểu "3D" quen thuộc của app học ngôn ngữ: có một lớp viền dày ở đáy
 * làm bóng, khi bấm thì nút tụt xuống và bóng biến mất. Cảm giác bấm rõ ràng
 * này quan trọng vì người học bấm hàng trăm lần mỗi buổi.
 */
const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-primary text-white border-primary-dark hover:brightness-105 disabled:bg-locked disabled:border-locked-dark disabled:text-locked-ink",
  info: "bg-info text-white border-info-dark hover:brightness-105 disabled:bg-locked disabled:border-locked-dark disabled:text-locked-ink",
  danger:
    "bg-danger text-white border-danger-dark hover:brightness-105 disabled:bg-locked disabled:border-locked-dark disabled:text-locked-ink",
  outline:
    "bg-surface text-ink-muted border-line-strong hover:bg-surface-alt disabled:text-locked-ink",
  ghost:
    "bg-transparent text-ink-muted border-transparent hover:bg-surface-alt disabled:text-locked-ink",
};

const SIZES: Record<Size, string> = {
  sm: "h-10 px-4 text-sm",
  md: "h-12 px-5 text-[15px]",
  lg: "h-14 px-7 text-base",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
  children: ReactNode;
}

export function Button({
  variant = "primary",
  size = "md",
  fullWidth = false,
  className = "",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      className={[
        "inline-flex items-center justify-center gap-2 rounded-2xl border-b-4",
        "font-extrabold uppercase tracking-wide select-none",
        "transition-[filter,transform,background-color] duration-100",
        "active:border-b-0 active:translate-y-1",
        "disabled:active:translate-y-0 disabled:active:border-b-4 disabled:brightness-100",
        VARIANTS[variant],
        SIZES[size],
        fullWidth ? "w-full" : "",
        className,
      ].join(" ")}
    >
      {children}
    </button>
  );
}
