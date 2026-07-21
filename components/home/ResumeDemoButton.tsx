"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { t } from "@/locales";

export function ResumeDemoButton() {
  const router = useRouter();

  const handleClick = () => {
    router.push("/crm");
  };

  return (
    <Button
      variant="primary"
      size="md"
      onClick={handleClick}
      aria-label={t("navigation.resumeDemo")}
    >
      {t("navigation.resumeDemo")}
    </Button>
  );
}
