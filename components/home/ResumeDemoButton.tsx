"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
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
      <Typography variant="body" as="span" className="text-inherit">
        {t("navigation.resumeDemo")}
      </Typography>
    </Button>
  );
}
