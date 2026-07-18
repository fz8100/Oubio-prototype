"use client";

import React, { useId } from "react";
import { Typography } from "./Typography";

interface CheckboxProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "type"
> {
  label: string;
}

export function Checkbox({ label, id, className = "", ...props }: CheckboxProps) {
  const generatedId = useId();
  const checkboxId = id ?? props.name ?? generatedId;

  return (
    <label
      htmlFor={checkboxId}
      className={`inline-flex min-h-11 cursor-pointer items-center gap-2 ${className}`}
    >
      <input
        id={checkboxId}
        type="checkbox"
        className="focus:ring-accent/50 h-4 w-4 rounded border-border text-accent focus:ring-2"
        {...props}
      />
      <Typography variant="body" as="span">
        {label}
      </Typography>
    </label>
  );
}
