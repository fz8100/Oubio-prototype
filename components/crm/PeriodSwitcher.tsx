"use client";

import { Button } from "@/components/ui/Button";
import { t } from "@/locales";

export function PeriodSwitcher() {
  return (
    <div role="group" aria-label={t("crmDashboard.periodLabel")}>
      <Button variant="primary" size="sm" aria-pressed="true" className="rounded-full">
        {t("crmDashboard.periodThisMonth")}
      </Button>
    </div>
  );
}
