"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Building2, Receipt, Settings } from "lucide-react";
import { Tooltip } from "@/components/ui/Tooltip";
import { Button } from "@/components/ui/Button";
import { OubioLogo } from "@/components/brand/OubioLogo";
import { t } from "@/locales";

const NAV_ITEMS = [
  {
    href: "/crm" as const,
    icon: <LayoutDashboard className="h-5 w-5" />,
    label: "navigation.overview" as const,
  },
  {
    href: "/crm/accounts" as const,
    icon: <Building2 className="h-5 w-5" />,
    label: "navigation.accounts" as const,
  },
  {
    href: "/crm/invoices" as const,
    icon: <Receipt className="h-5 w-5" />,
    label: "navigation.invoices" as const,
  },
  {
    href: "/workspace" as const,
    icon: <OubioLogo size={28} title={t("navigation.workspace")} />,
    label: "navigation.workspace" as const,
  },
];

export function IconSidebar() {
  const pathname = usePathname();

  const isActive = (href: string) => {
    if (href === "/crm") return pathname === "/crm";
    return pathname.startsWith(href);
  };

  return (
    <nav
      className="flex w-[72px] shrink-0 flex-col items-center border-r border-border bg-surface py-3"
      aria-label={t("navigation.primary")}
    >
      <div
        className="mt-3 flex h-9 items-center justify-center px-1"
        aria-label={t("common.crmName")}
      >
        <span className="truncate text-[11px] font-semibold uppercase tracking-wider text-text-tertiary">
          {t("common.crmShortName")}
        </span>
      </div>

      <div className="mt-6 flex flex-1 flex-col items-center gap-5">
        {NAV_ITEMS.map((item) => {
          const active = isActive(item.href);
          return (
            <Tooltip key={item.href} content={t(item.label)}>
              <Link
                href={item.href}
                className={`focus-visible:ring-accent/50 flex h-11 w-11 items-center justify-center rounded-xl transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 ${
                  active
                    ? "bg-accent text-white"
                    : "text-text-secondary hover:bg-surface-subtle hover:text-text-primary"
                }`}
                aria-current={active ? "page" : undefined}
                aria-label={t(item.label)}
              >
                {item.icon}
              </Link>
            </Tooltip>
          );
        })}
      </div>

      {/* Settings — intentionally not functional but keyboard-accessible */}
      <div className="mb-2 mt-auto">
        <Tooltip content={t("navigation.settingsUnavailable")}>
          <Button
            variant="ghost"
            size="sm"
            className="min-w-11 px-0 text-text-tertiary opacity-60"
            aria-label={t("navigation.settings")}
            aria-description={t("navigation.settingsUnavailable")}
            aria-disabled="true"
            onClick={(e) => e.preventDefault()}
          >
            <Settings className="h-5 w-5" />
          </Button>
        </Tooltip>
      </div>
    </nav>
  );
}
