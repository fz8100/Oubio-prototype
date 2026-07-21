"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { apiRequest } from "@/lib/api-client";
import { z } from "zod";
import { t } from "@/locales";

const emptyResponseSchema = z.object({}).passthrough();

export function EndDemoButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleClick = async () => {
    setLoading(true);
    try {
      await apiRequest("/api/oubio/session/end", emptyResponseSchema, { method: "POST" });
      router.push("/");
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
      aria-label={t("workspace.endDemo")}
    >
      {t("workspace.endDemo")}
    </Button>
  );
}
