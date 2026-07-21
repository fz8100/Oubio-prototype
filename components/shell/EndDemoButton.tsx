"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { apiRequest } from "@/lib/api-client";
import { z } from "zod";
import { t } from "@/locales";

const emptyResponseSchema = z.object({}).passthrough();

export function EndDemoButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleClick = async () => {
    setLoading(true);
    setError(null);
    try {
      await apiRequest("/api/oubio/session/end", emptyResponseSchema, { method: "POST" });
      router.push("/");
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
        aria-label={t("workspace.endDemo")}
      >
        {t("workspace.endDemo")}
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
  return t("workspace.endDemoFailed");
}
