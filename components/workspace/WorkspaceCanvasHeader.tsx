"use client";

import React from "react";
import { History } from "lucide-react";
import { OubioLogo } from "@/components/brand/OubioLogo";
import { Button } from "@/components/ui/Button";
import { Tooltip } from "@/components/ui/Tooltip";
import { Typography } from "@/components/ui/Typography";
import { useWorkspaceHistory } from "@/app/workspace/history-context";
import { t } from "@/locales";

export function WorkspaceCanvasHeader() {
  const { count, setOpen, buttonRef } = useWorkspaceHistory();

  return (
    <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border bg-surface px-4 py-3 sm:px-6">
      <div className="flex min-w-0 items-center gap-2">
        <OubioLogo size={28} title={t("common.appName")} />
        <div className="min-w-0">
          <Typography
            variant="body"
            as="span"
            className="font-semibold tracking-tight text-text-primary"
          >
            {t("common.appName")}
          </Typography>
          <Typography variant="caption" className="hidden sm:block">
            {t("common.appDescription")}
          </Typography>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <Tooltip content={t("navigation.history")}>
          <Button
            ref={buttonRef}
            variant="ghost"
            size="sm"
            onClick={() => setOpen(true)}
            className="relative min-w-11 px-0"
            aria-label={t("navigation.history")}
          >
            <History className="h-4 w-4" aria-hidden="true" />
            {count > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] text-white">
                {count}
              </span>
            )}
          </Button>
        </Tooltip>
      </div>
    </div>
  );
}
