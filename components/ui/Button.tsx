"use client";

import React from "react";

type ButtonVariant = "primary" | "secondary" | "destructive" | "ghost" | "link";

type ButtonSize = "sm" | "md" | "lg";

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    "bg-accent text-white hover:bg-accent-hover focus-visible:ring-2 focus-visible:ring-accent/50",
  secondary:
    "bg-surface text-text-primary border border-border hover:bg-surface-subtle focus-visible:ring-2 focus-visible:ring-border-strong",
  destructive:
    "bg-semantic-red text-white hover:bg-semantic-red/90 focus-visible:ring-2 focus-visible:ring-semantic-red/50",
  ghost:
    "text-text-secondary hover:bg-surface-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-strong",
  link: "text-semantic-blue underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-semantic-blue/50",
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: "min-h-11 px-3 py-1.5 text-[13px] rounded-md",
  md: "min-h-11 px-4 py-2 text-[14px] rounded-md",
  lg: "min-h-11 px-5 py-2.5 text-[15px] rounded-md",
};

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  children: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = "primary",
    size = "md",
    loading = false,
    disabled,
    children,
    className = "",
    type = "button",
    ...props
  }: ButtonProps,
  ref,
) {
  const isDisabled = disabled || loading;

  return (
    <button
      ref={ref}
      type={type}
      className={`inline-flex items-center justify-center gap-2 font-medium transition-all duration-150 focus-visible:outline-none active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
      disabled={isDisabled}
      aria-busy={loading}
      {...props}
    >
      {loading && (
        <svg
          className="h-4 w-4 animate-spin"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
          />
        </svg>
      )}
      {children}
    </button>
  );
});
