"use client";

import React, { useCallback, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Bell, HelpCircle, Settings } from "lucide-react";
import { SearchField } from "./SearchField";
import { Button } from "@/components/ui/Button";
import { Tooltip } from "@/components/ui/Tooltip";
import { Typography } from "@/components/ui/Typography";
import { t } from "@/locales";
import { isSessionIsolated } from "@/lib/is-session-isolated";
import { ResetDemoButton } from "@/components/shell/ResetDemoButton";
import { EndDemoButton } from "@/components/shell/EndDemoButton";

interface TopBarProps {
  variant: "crm" | "workspace";
  title?: string;
  subtitle?: string;
}

export function TopBar(props: TopBarProps) {
  return props.variant === "workspace" ? <WorkspaceTopBar {...props} /> : <CrmTopBar />;
}

function WorkspaceTopBar({ title, subtitle }: TopBarProps) {
  const showSessionButtons = isSessionIsolated();

  return (
    <header className="flex min-h-16 flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-3 py-2 sm:px-6">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:gap-4">
        <div className="min-w-0">
          <Typography variant="section-title" className="truncate">
            {title ?? t("workspace.pageTitle")}
          </Typography>
          {subtitle && <Typography variant="caption">{subtitle}</Typography>}
        </div>
        <div className="bg-green-soft flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1">
          <span className="h-2 w-2 rounded-full bg-semantic-green" aria-hidden="true" />
          <Typography variant="caption" as="span" className="text-semantic-green">
            {t("workspace.connectedTo")}
          </Typography>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {showSessionButtons && (
          <>
            <ResetDemoButton />
            <EndDemoButton />
          </>
        )}
        <Link
          href="/crm"
          className="focus-visible:ring-accent/50 flex min-h-11 items-center gap-1.5 rounded-md border border-border px-3 text-[12px] font-medium text-text-secondary transition-colors hover:bg-surface-subtle hover:text-text-primary focus-visible:outline-none focus-visible:ring-2"
        >
          {t("navigation.openCrm")}
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </header>
  );
}

function CrmTopBar() {
  const router = useRouter();
  const [searchValue, setSearchValue] = useState("");
  const submitSearch = useCallback(
    (value: string) => {
      const query = value ? `?search=${encodeURIComponent(value)}` : "";
      router.push(`/crm/accounts${query}`);
    },
    [router],
  );

  return (
    <header className="flex min-h-16 items-center justify-between gap-2 border-b border-border bg-surface px-3 py-2 sm:px-6">
      <div className="min-w-0">
        <Typography variant="section-title" className="truncate">
          {t("common.crmName")}
        </Typography>
      </div>

      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        <SearchField
          className="hidden w-56 md:block"
          value={searchValue}
          onChange={setSearchValue}
          onSubmit={submitSearch}
        />
        <UnavailableIcon
          label={t("common.help")}
          explanation={t("common.helpUnavailable")}
          icon={<HelpCircle className="h-4 w-4" aria-hidden="true" />}
        />
        <UnavailableIcon
          label={t("common.notifications")}
          explanation={t("common.notificationsUnavailable")}
          icon={<Bell className="h-4 w-4" aria-hidden="true" />}
        />
        <UnavailableIcon
          label={t("navigation.settings")}
          explanation={t("navigation.settingsUnavailable")}
          icon={<Settings className="h-4 w-4" aria-hidden="true" />}
        />
        <div className="ml-1 flex items-center gap-2 border-l border-border pl-2">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-accent text-[11px] font-medium text-white">
            MC
          </div>
          <div className="hidden flex-col lg:flex">
            <Typography variant="body-small" className="font-medium leading-tight">
              {t("common.demoUserName")}
            </Typography>
            <Typography variant="caption">{t("common.demoUserRole")}</Typography>
          </div>
        </div>
      </div>
    </header>
  );
}

function UnavailableIcon({
  label,
  explanation,
  icon,
}: {
  label: string;
  explanation: string;
  icon: React.ReactNode;
}) {
  return (
    <Tooltip content={explanation}>
      <Button
        variant="ghost"
        size="sm"
        className="min-w-11 px-0 text-text-tertiary"
        aria-label={label}
        aria-description={explanation}
        aria-disabled="true"
        onClick={(event) => event.preventDefault()}
      >
        {icon}
      </Button>
    </Tooltip>
  );
}
