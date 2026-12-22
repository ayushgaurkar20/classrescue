import React from "react";

export function LogoMark({ className = "w-7 h-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="28" height="28" rx="6" fill="#18181b" />
      <path
        d="M7 9h14M7 14h14M7 19h8M12 7v14"
        stroke="#f7f7f5"
        strokeWidth="1.5"
        strokeLinecap="square"
      />
      <rect x="17" y="16" width="4" height="4" rx="0.5" fill="#d97706" />
    </svg>
  );
}
