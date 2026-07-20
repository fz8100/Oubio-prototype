"use client";

import { Typography } from "@/components/ui/Typography";

/**
 * Small indicator shown when FOUNDER_SANDBOX=true.
 * Displays "Demo data" and a shared-sandbox notice.
 */
export function DemoSandboxIndicator() {
  return (
    <div className="border-yellow-soft bg-yellow-soft/80 fixed bottom-3 right-3 z-50 rounded-md border px-3 py-1.5 text-[12px] text-text-secondary shadow-sm">
      <Typography variant="body-small" as="span">
        Demo data
      </Typography>
      <span className="mx-1.5 text-text-tertiary" aria-hidden="true">
        ·
      </span>
      <Typography variant="body-small" as="span">
        Shared sandbox — changes affect all visitors
      </Typography>
    </div>
  );
}
