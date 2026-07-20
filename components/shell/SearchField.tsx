"use client";

import React from "react";
import { Search } from "lucide-react";
import { t } from "@/locales";

interface SearchFieldProps {
  placeholder?: string;
  value?: string;
  onChange?: (value: string) => void;
  onSubmit?: (value: string) => void;
  className?: string;
}

export function SearchField({
  placeholder,
  value,
  onChange,
  onSubmit,
  className = "",
}: SearchFieldProps) {
  return (
    <form
      className={`relative ${className}`}
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit?.(value?.trim() ?? "");
      }}
    >
      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-tertiary" />
      <input
        type="text"
        value={value ?? ""}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder={placeholder ?? t("common.search")}
        className="focus:ring-accent/50 w-full rounded-lg border border-border bg-surface py-2 pl-10 pr-3 text-[14px] text-text-primary transition-colors duration-150 placeholder:text-text-tertiary focus:outline-none focus:ring-2"
        aria-label={placeholder ?? t("common.search")}
      />
    </form>
  );
}
