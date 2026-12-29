import React from "react";

interface ReangleLogoProps {
  size?: number;
}

/** Custom geometric dual-angle viewfinder mark representing A-cam to B-cam re-framing */
export function ReangleLogo({ size = 26 }: ReangleLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="8" fill="#18181c" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
      {/* Secondary A-cam reference plane */}
      <path
        d="M7 12.5V9.5C7 8.67 7.67 8 8.5 8H19.5C20.33 8 21 8.67 21 9.5V19.5C21 20.33 20.33 21 19.5 21H17"
        stroke="#71717a"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Primary reframed B-cam plane (amber) */}
      <path
        d="M11 13.5L23.5 11.5C24.33 11.37 25 12.01 25 12.85V22.5C25 23.33 24.33 24 23.5 24H12.5C11.67 24 11 23.33 11 22.5V13.5Z"
        fill="#f59e0b"
        fillOpacity="0.16"
        stroke="#f59e0b"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Pivot/lens focus dot */}
      <circle cx="18" cy="18" r="2.2" fill="#f59e0b" />
    </svg>
  );
}
