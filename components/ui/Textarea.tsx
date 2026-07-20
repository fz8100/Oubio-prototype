"use client";

import React, { useId } from "react";
import { Typography } from "./Typography";

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
  helpText?: string;
}

export function Textarea({
  label,
  error,
  helpText,
  id,
  className = "",
  ...props
}: TextareaProps) {
  const generatedId = useId();
  const textareaId = id ?? props.name ?? generatedId;
  const descriptionId = error
    ? `${textareaId}-error`
    : helpText
      ? `${textareaId}-help`
      : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <Typography
        variant="label"
        as="label"
        htmlFor={textareaId}
        className="font-medium text-text-primary"
      >
        {label}
      </Typography>
      <textarea
        id={textareaId}
        className={`focus:ring-accent/50 min-h-24 resize-y rounded-md border bg-surface px-3 py-2 text-[14px] text-text-primary transition-colors focus:outline-none focus:ring-2 ${
          error ? "border-semantic-red" : "border-border hover:border-border-strong"
        } ${className}`}
        aria-invalid={Boolean(error)}
        aria-describedby={descriptionId}
        {...props}
      />
      {error && (
        <Typography
          id={`${textareaId}-error`}
          variant="caption"
          role="alert"
          className="text-semantic-red"
        >
          {error}
        </Typography>
      )}
      {helpText && !error && (
        <Typography id={`${textareaId}-help`} variant="caption">
          {helpText}
        </Typography>
      )}
    </div>
  );
}
