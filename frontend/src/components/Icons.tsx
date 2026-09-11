import type { SVGProps } from "react";

/**
 * Bộ icon vẽ tay bằng SVG inline.
 *
 * Không dùng thư viện icon vì chỉ cần chục hình, và inline SVG thì đổi màu theo
 * `currentColor` được ngay — nút tim đỏ, ngọn lửa cam, node xám khi khoá đều
 * dùng chung một component.
 */
type IconProps = SVGProps<SVGSVGElement>;

const base = (props: IconProps) => ({
  width: 24,
  height: 24,
  viewBox: "0 0 24 24",
  fill: "none",
  xmlns: "http://www.w3.org/2000/svg",
  ...props,
});

export const HeartIcon = (props: IconProps) => (
  <svg {...base(props)} aria-hidden="true">
    <path
      d="M12 20.5 4.2 13c-2-1.9-2-5.1 0-7a5.1 5.1 0 0 1 7.1 0l.7.7.7-.7a5.1 5.1 0 0 1 7.1 0c2 1.9 2 5.1 0 7L12 20.5Z"
      fill="currentColor"
    />
  </svg>
);

export const FlameIcon = (props: IconProps) => (
  <svg {...base(props)} aria-hidden="true">
    <path
      d="M12.8 2c.4 2.6-.6 4.2-2 5.6-1.6 1.6-3.5 3-3.5 6.1A6.7 6.7 0 0 0 14 20.3c3.2-.6 5.3-3.4 5-6.7-.2-2-1.1-3.3-2-4.4-.3 1-1 1.7-1.9 2 .5-3.4-.8-6.5-2.3-9.2Z"
      fill="currentColor"
    />
  </svg>
);

export const StarIcon = (props: IconProps) => (
  <svg {...base(props)} aria-hidden="true">
    <path
      d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8L12 3.5Z"
      fill="currentColor"
    />
  </svg>
);

export const CheckIcon = (props: IconProps) => (
  <svg {...base(props)} aria-hidden="true">
    <path
      d="m5 12.5 4.5 4.5L19 7.5"
      stroke="currentColor"
      strokeWidth="3.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const LockIcon = (props: IconProps) => (
  <svg {...base(props)} aria-hidden="true">
    <path
      d="M7 10V8a5 5 0 0 1 10 0v2"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    <rect x="4.5" y="10" width="15" height="10.5" rx="3" fill="currentColor" />
  </svg>
);

export const CloseIcon = (props: IconProps) => (
  <svg {...base(props)} aria-hidden="true">
    <path
      d="M6 6l12 12M18 6 6 18"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
    />
  </svg>
);

export const BookIcon = (props: IconProps) => (
  <svg {...base(props)} aria-hidden="true">
    <path
      d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z"
      fill="currentColor"
    />
    <path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H19v3H6.5A2.5 2.5 0 0 1 4 20.5Z" fill="currentColor" opacity=".5" />
  </svg>
);

export const DumbbellIcon = (props: IconProps) => (
  <svg {...base(props)} aria-hidden="true">
    <rect x="2" y="9" width="3.5" height="6" rx="1.4" fill="currentColor" />
    <rect x="18.5" y="9" width="3.5" height="6" rx="1.4" fill="currentColor" />
    <rect x="5.5" y="7" width="4" height="10" rx="1.6" fill="currentColor" />
    <rect x="14.5" y="7" width="4" height="10" rx="1.6" fill="currentColor" />
    <rect x="9" y="10.6" width="6" height="2.8" rx="1.2" fill="currentColor" />
  </svg>
);

export const UserIcon = (props: IconProps) => (
  <svg {...base(props)} aria-hidden="true">
    <circle cx="12" cy="8" r="4" fill="currentColor" />
    <path d="M4 20.5c0-3.6 3.6-5.5 8-5.5s8 1.9 8 5.5v.5H4v-.5Z" fill="currentColor" />
  </svg>
);

export const GlobeIcon = (props: IconProps) => (
  <svg {...base(props)} aria-hidden="true">
    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.2" />
    <path
      d="M3.5 12h17M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"
      stroke="currentColor"
      strokeWidth="2.2"
    />
  </svg>
);

export const SpeakerIcon = (props: IconProps) => (
  <svg {...base(props)} aria-hidden="true">
    <path d="M4 9.5h3.5L12 5.5v13L7.5 14.5H4v-5Z" fill="currentColor" />
    <path
      d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.6 7.6 0 0 1 0 11"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
  </svg>
);

export const LogoutIcon = (props: IconProps) => (
  <svg {...base(props)} aria-hidden="true">
    <path
      d="M15 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2v-2"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <path
      d="M11 12h10m0 0-3-3m3 3-3 3"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const TrophyIcon = (props: IconProps) => (
  <svg {...base(props)} aria-hidden="true">
    <path
      d="M7 4h10v5a5 5 0 0 1-10 0V4Z"
      fill="currentColor"
    />
    <path
      d="M7 5.5H4.5v1A3.5 3.5 0 0 0 8 10M17 5.5h2.5v1A3.5 3.5 0 0 1 16 10"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
    <path d="M10 14h4l.6 4H9.4l.6-4ZM7.5 20h9" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

/** Bút chì — lối vào khu soạn nội dung, chỉ hiện với biên tập viên. */
export const PencilIcon = (props: IconProps) => (
  <svg {...base(props)} aria-hidden="true">
    <path
      d="M4 16.2 15.4 4.8a2.6 2.6 0 0 1 3.8 3.8L7.8 20H4v-3.8Z"
      fill="currentColor"
    />
    <path d="M13.6 6.6 17.4 10.4" stroke="var(--surface)" strokeWidth="1.8" />
  </svg>
);
