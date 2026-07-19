import React from "react";
import { AppShell } from "@/components/crm/AppShell";
import { TopBar } from "@/components/shell/TopBar";
import { t } from "@/locales";

export default function CrmLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell
      topBar={
        <TopBar variant="crm" title={t("crmDashboard.eyebrow")} subtitle="Oubio CRM" />
      }
    >
      {children}
    </AppShell>
  );
}
