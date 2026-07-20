import React from "react";

interface NorthstarCrmLogoProps {
  size?: number;
  className?: string;
  title?: string;
}

export function NorthstarCrmLogo({
  size = 32,
  className,
  title = "Northstar CRM",
}: NorthstarCrmLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      width={size}
      height={size}
      className={className}
      role={title ? "img" : "presentation"}
      aria-label={title}
      style={{ background: "transparent", display: "block" }}
    >
      <rect x="0" y="0" width="32" height="32" rx="7" fill="#1E3A5F" />
      <path
        fill="#FFFFFF"
        d="M16 5 L18.2 13.8 L27 16 L18.2 18.2 L16 27 L13.8 18.2 L5 16 L13.8 13.8 Z"
      />
      <circle cx="16" cy="16" r="2.4" fill="#1E3A5F" />
    </svg>
  );
}
