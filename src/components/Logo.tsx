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
      <rect width="28" height="28" rx="7" fill="#171717" />
      <rect x="6.5" y="6.5" width="6.5" height="6.5" rx="1.5" fill="#FFFFFF" />
      <rect x="15" y="6.5" width="6.5" height="6.5" rx="1.5" fill="#FFFFFF" fillOpacity="0.35" />
      <rect x="6.5" y="15" width="6.5" height="6.5" rx="1.5" fill="#FFFFFF" fillOpacity="0.35" />
      <rect x="15" y="15" width="6.5" height="6.5" rx="1.5" fill="#F59E0B" />
    </svg>
  );
}
