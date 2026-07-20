import React from "react";

interface OubioLogoProps {
  size?: number;
  className?: string;
  title?: string;
}

export function OubioLogo({ size = 28, className, title = "Oubio" }: OubioLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="52 100 566 566"
      width={size}
      height={size}
      className={className}
      role={title ? "img" : "presentation"}
      aria-label={title}
      style={{ background: "transparent", display: "block" }}
    >
      <defs>
        <clipPath id="oubio-ring-clip" clipPathUnits="userSpaceOnUse">
          <path
            clipRule="evenodd"
            d="M335,104 L563,243.5 L563,522.5 L335,662 L107,522.5 L107,243.5 Z
               M335,250 L445,317 L445,450 L335,517 L225,450 L225,317 Z"
          />
        </clipPath>
      </defs>

      <path
        fill="#2B7CB8"
        fillRule="evenodd"
        d="M335,104 L563,243.5 L563,522.5 L335,662 L107,522.5 L107,243.5 Z
           M335,250 L445,317 L445,450 L335,517 L225,450 L225,317 Z"
      />

      <g
        clipPath="url(#oubio-ring-clip)"
        stroke="#FFFFFF"
        strokeWidth={6}
        strokeLinejoin="miter"
      >
        <polygon
          fill="#2B7CB8"
          points="107,243.5 335,104 335,178 172,278 172,330 107,330"
        />
        <polygon fill="#2B7CB8" points="335,104 563,243.5 563,278 498,278 335,178" />
        <polygon fill="#3596B8" points="498,278 563,278 563,345 498,345" />
        <polygon
          fill="#2B7CB8"
          points="498,345 563,345 563,522.5 335,662 335,588 498,488"
        />
        <polygon
          fill="#2B7CB8"
          points="107,330 172,330 172,488 335,588 335,662 107,522.5"
        />

        <polygon fill="#2B7CB8" points="335,178 172,278 225,317 335,250" />
        <polygon fill="#7FCCC8" points="335,178 498,278 445,317 335,250" />
        <polygon fill="#FA6A33" points="498,278 498,383 445,383 445,317" />
        <polygon fill="#FA6A33" points="498,383 498,488 445,450 445,383" />
        <polygon fill="#D8F2F2" points="498,488 335,588 335,517 445,450" />
        <polygon fill="#8FD5D0" points="335,588 253.5,538 280,483.5 335,517" />
        <polygon fill="#FA6A33" points="253.5,538 172,488 225,450 280,483.5" />
        <polygon fill="#FA6A33" points="172,488 172,383 225,383 225,450" />
        <polygon fill="#7FCCC8" points="172,383 172,278 225,317 225,383" />
      </g>
    </svg>
  );
}
