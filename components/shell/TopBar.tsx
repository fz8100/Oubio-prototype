"use client";

import React from "react";
import Link from "next/link";
import { HelpCircle, Bell, History, ArrowUpRight } from "lucide-react";
import { SearchField } from "./SearchField";
import { Tooltip } from "@/components/ui/Tooltip";
import { Typography } from "@/components/ui/Typography";
import { t } from "@/locales";

interface TopBarProps {
  variant: "crm" | "workspace";
  title?: string;
  subtitle?: string;
  historyCount?: number;
  onHistoryClick?: () => void;
}

export function TopBar({
  variant,
  title,
  subtitle,
  historyCount,
  onHistoryClick,
}: TopBarProps) {
  if (variant === "workspace") {
    return (
      <header className="flex h-16 items-center justify-between border-b border-border bg-surface px-6">
        <div className="flex items-center gap-4">
          <div>
            <Typography variant="section-title">
              {title ?? t("workspace.pageTitle")}
            </Typography>
            {subtitle && <Typography variant="caption">{subtitle}</Typography>}
          </div>
          <div className="bg-green-soft flex items-center gap-1.5 rounded-full px-2.5 py-1">
            <span className="h-2 w-2 rounded-full bg-semantic-green" />
            <span className="text-[12px] text-semantic-green">
              {t("workspace.connectedTo")}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/crm"
            className="flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-[13px] font-medium text-text-secondary transition-colors hover:bg-surface-subtle hover:text-text-primary"
          >
            {t("navigation.openCrm")}
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>

          <Tooltip content={t("navigation.history")}>
            <button
              onClick={onHistoryClick}
              className="relative flex h-8 w-8 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-surface-subtle hover:text-text-primary"
              aria-label={t("navigation.history")}
            >
              <History className="h-4 w-4" />
              {historyCount !== undefined && historyCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-medium text-white">
                  {historyCount}
                </span>
              )}
            </button>
          </Tooltip>
        </div>
      </header>
    );
  }

  // CRM variant
  return (
    <header className="flex h-16 items-center justify-between border-b border-border bg-surface px-6">
      <div className="flex items-center gap-4">
        {title && <Typography variant="section-title">{title}</Typography>}
        {subtitle && (
          <Typography variant="caption" className="hidden md:block">
            {subtitle}
          </Typography>
        )}
      </div>

      <div className="flex items-center gap-3">
        <SearchField className="hidden w-56 md:block" />

        <Tooltip content={t("common.help")}>
          <button
            className="flex h-8 w-8 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-surface-subtle hover:text-text-primary"
            aria-label={t("common.help")}
          >
            <HelpCircle className="h-4 w-4" />
          </button>
        </Tooltip>

        <Tooltip content={t("common.notifications")}>
          <button
            className="flex h-8 w-8 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-surface-subtle hover:text-text-primary"
            aria-label={t("common.notifications")}
          >
            <Bell className="h-4 w-4" />
          </button>
        </Tooltip>

        <div className="ml-2 flex items-center gap-2 border-l border-border pl-3">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-[11px] font-medium text-white">
            MC
          </div>
          <div className="hidden flex-col md:flex">
            <span className="text-[13px] font-medium leading-tight text-text-primary">
              Maya Chen
            </span>
            <span className="text-[11px] leading-tight text-text-tertiary">
              Revenue Operations
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
