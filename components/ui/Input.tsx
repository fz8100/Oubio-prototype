"use client";

import React, { useId } from "react";
import { Typography } from "./Typography";

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  helpText?: string;
}

export function Input({
  label,
  error,
  helpText,
  id,
  className = "",
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? props.name ?? generatedId;
  const descriptionId = error
    ? `${inputId}-error`
    : helpText
      ? `${inputId}-help`
      : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <Typography
        variant="label"
        as="label"
        htmlFor={inputId}
        className="font-medium text-text-primary"
      >
        {label}
      </Typography>
      <input
        id={inputId}
        className={`focus:ring-accent/50 min-h-11 rounded-md border bg-surface px-3 py-2 text-[14px] text-text-primary transition-colors duration-150 placeholder:text-text-tertiary focus:outline-none focus:ring-2 ${
          error
            ? "focus:ring-semantic-red/50 border-semantic-red"
            : "border-border hover:border-border-strong"
        } ${className}`}
        aria-invalid={Boolean(error)}
        aria-describedby={descriptionId}
        {...props}
      />
      {error && (
        <Typography
          id={`${inputId}-error`}
          variant="caption"
          role="alert"
          className="text-semantic-red"
        >
          {error}
        </Typography>
      )}
      {helpText && !error && (
        <Typography id={`${inputId}-help`} variant="caption">
          {helpText}
        </Typography>
      )}
    </div>
  );
}
