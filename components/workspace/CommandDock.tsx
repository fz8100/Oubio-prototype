"use client";

import React, { useState, useRef } from "react";
import { ArrowUp, Loader2 } from "lucide-react";
import { t } from "@/locales";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";

interface CommandDockProps {
  onSubmit: (command: string) => Promise<boolean>;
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

  const handleSubmit = async () => {
    const trimmed = input.trim();
    if (!trimmed || disabled) return;
    const succeeded = await onSubmit(trimmed);
    if (succeeded) setInput("");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      void handleSubmit();
    }
  };

  return (
    <div className="border-t border-border bg-surface px-6 py-3">
      {statusLabel && (
        <div className="mb-2 flex items-center gap-2">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-semantic-blue" />
          <Typography
            variant="caption"
            as="span"
            className="font-medium text-semantic-blue"
          >
            {statusLabel}
          </Typography>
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
          <Button
            variant="primary"
            size="sm"
            onClick={() => void handleSubmit()}
            disabled={disabled || !input.trim()}
            className="h-10 min-h-10 w-10 min-w-10 rounded-full p-0"
            aria-label={t("workspace.runCommand")}
          >
            {disabled ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ArrowUp className="h-4 w-4" />
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
