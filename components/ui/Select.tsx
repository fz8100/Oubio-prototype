"use client";

import React, { useId } from "react";
import { Typography } from "./Typography";

interface SelectOption {
  label: string;
  value: string;
}

interface SelectProps extends Omit<
  React.SelectHTMLAttributes<HTMLSelectElement>,
  "children"
> {
  label: string;
  error?: string;
  options: SelectOption[];
  placeholder?: string;
}

export function Select({
  label,
  error,
  options,
  placeholder,
  id,
  className = "",
  ...props
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? props.name ?? generatedId;
  const errorId = error ? `${selectId}-error` : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <Typography
        variant="label"
        as="label"
        htmlFor={selectId}
        className="font-medium text-text-primary"
      >
        {label}
      </Typography>
      <select
        id={selectId}
        className={`focus:ring-accent/50 min-h-11 rounded-md border bg-surface px-3 py-2 text-[14px] text-text-primary transition-colors duration-150 focus:outline-none focus:ring-2 ${
          error
            ? "focus:ring-semantic-red/50 border-semantic-red"
            : "border-border hover:border-border-strong"
        } ${className}`}
        aria-invalid={Boolean(error)}
        aria-describedby={errorId}
        {...props}
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error && (
        <Typography
          id={errorId}
          variant="caption"
          role="alert"
          className="text-semantic-red"
        >
          {error}
        </Typography>
      )}
    </div>
  );
}
