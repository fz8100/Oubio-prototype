"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { apiRequest } from "@/lib/api-client";
import { sessionStartResponseSchema } from "@/lib/session/schemas";
import { markOubioCachesDirty } from "@/lib/oubio-cache";
import { t } from "@/locales";

export function ResetDemoButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleClick = async () => {
    setLoading(true);
    setError(null);
    try {
      await apiRequest("/api/oubio/session/reset", sessionStartResponseSchema, {
        method: "POST",
      });
      window.dispatchEvent(new CustomEvent("oubio:history-changed"));
      markOubioCachesDirty();
      router.refresh();
      setLoading(false);
    } catch (caught) {
      setError(getErrorMessage(caught));
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center gap-2">
      <Button
        variant="ghost"
        size="sm"
        loading={loading}
        onClick={handleClick}
        aria-label={t("workspace.resetDemo")}
      >
        {t("workspace.resetDemo")}
      </Button>
      {error && (
        <Typography
          variant="caption"
          className="text-semantic-red"
          role="alert"
          aria-live="polite"
        >
          {error}
        </Typography>
      )}
    </div>
  );
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return t("workspace.resetDemoFailed");
}
