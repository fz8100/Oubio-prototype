"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { apiRequest } from "@/lib/api-client";
import { sessionStartResponseSchema } from "@/lib/session/schemas";
import { markOubioCachesDirty } from "@/lib/oubio-cache";
import { t } from "@/locales";

export function ResetDemoButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleClick = async () => {
    setLoading(true);
    try {
      await apiRequest("/api/oubio/session/reset", sessionStartResponseSchema, {
        method: "POST",
      });
      window.dispatchEvent(new CustomEvent("oubio:history-changed"));
      markOubioCachesDirty();
      router.refresh();
    } catch {
      setLoading(false);
    }
  };

  return (
    <Button
      variant="ghost"
      size="sm"
      loading={loading}
      onClick={handleClick}
      aria-label={t("workspace.resetDemo")}
    >
      {t("workspace.resetDemo")}
    </Button>
  );
}
