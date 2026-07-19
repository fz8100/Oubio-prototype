"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Building2, Receipt, Sparkles, Settings } from "lucide-react";
import { Tooltip } from "@/components/ui/Tooltip";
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
    icon: <Sparkles className="h-5 w-5" />,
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
      className="flex w-[72px] flex-col items-center border-r border-border bg-surface py-3"
      aria-label={t("navigation.overview")}
    >
      <div className="mb-6 mt-2 flex items-center justify-center">
        <span className="text-[18px] font-bold tracking-tight text-accent">O</span>
      </div>

      <div className="flex flex-1 flex-col items-center gap-5">
        {NAV_ITEMS.map((item) => {
          const active = isActive(item.href);
          return (
            <Tooltip key={item.href} content={t(item.label)}>
              <Link
                href={item.href}
                className={`focus-visible:ring-accent/50 flex h-10 w-10 items-center justify-center rounded-xl transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 ${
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

      <div className="mb-2 mt-auto">
        <Tooltip content={t("navigation.settings")}>
          <button
            className="focus-visible:ring-accent/50 flex h-10 w-10 items-center justify-center rounded-xl text-text-secondary transition-colors duration-150 hover:bg-surface-subtle hover:text-text-primary focus-visible:outline-none focus-visible:ring-2"
            aria-label={t("navigation.settings")}
            disabled
          >
            <Settings className="h-5 w-5" />
          </button>
        </Tooltip>
      </div>
    </nav>
  );
}
