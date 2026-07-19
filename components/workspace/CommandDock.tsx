"use client";

import React, { useState, useRef } from "react";
import { ArrowUp, Loader2 } from "lucide-react";
import { t } from "@/locales";

interface CommandDockProps {
  onSubmit: (command: string) => void;
  disabled?: boolean;
  statusLabel?: string;
}

export function CommandDock({
  onSubmit,
  disabled = false,
  statusLabel,
}: CommandDockProps) {
  const [input, setInput] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = () => {
    const trimmed = input.trim();
    if (!trimmed || disabled) return;
    onSubmit(trimmed);
    setInput("");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="border-t border-border bg-surface px-6 py-3">
      {statusLabel && (
        <div className="mb-2 flex items-center gap-2">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-semantic-blue" />
          <span className="text-[12px] font-medium text-semantic-blue">
            {statusLabel}
          </span>
        </div>
      )}
      <div className="mx-auto flex max-w-3xl items-center gap-3 rounded-xl border border-border bg-surface px-4 py-2 shadow-sm">
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={t("workspace.commandPlaceholder")}
          disabled={disabled}
          className="flex-1 bg-transparent text-[14px] text-text-primary placeholder:text-text-tertiary focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          aria-label={t("workspace.commandPlaceholder")}
        />
        <div className="flex items-center gap-2">
          <kbd className="hidden rounded-md border border-border bg-surface-subtle px-1.5 py-0.5 text-[11px] text-text-tertiary md:inline-block">
            {t("workspace.keyboardHint")}
          </kbd>
          <button
            onClick={handleSubmit}
            disabled={disabled || !input.trim()}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="Run command"
          >
            {disabled ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ArrowUp className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
