"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { apiRequest } from "@/lib/api-client";
import { sessionStartResponseSchema } from "@/lib/session/schemas";
import { t } from "@/locales";

export function StartDemoButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  const handleClick = async () => {
    setLoading(true);
    setError(false);
    try {
      await apiRequest("/api/oubio/session/start", sessionStartResponseSchema, {
        method: "POST",
      });
      setLoading(false);
      router.push("/crm");
    } catch {
      setError(true);
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-2">
      <Button
        variant="primary"
        size="md"
        loading={loading}
        onClick={handleClick}
        aria-label={t("navigation.startDemo")}
      >
        <Typography variant="body" as="span" className="text-inherit">
          {t("navigation.startDemo")}
        </Typography>
      </Button>
      {error && (
        <Typography variant="caption" className="text-semantic-red" role="alert">
          {t("navigation.startDemoFailed")}
        </Typography>
      )}
    </div>
  );
}
