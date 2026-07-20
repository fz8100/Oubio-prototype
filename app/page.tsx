import Link from "next/link";
import { Typography } from "@/components/ui/Typography";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { t } from "@/locales";

export default function HomePage() {
  return (
    <main className="flex min-h-[calc(100vh-48px)] items-center justify-center p-6">
      <Card padding="lg" className="w-full max-w-md text-center">
        <Typography variant="page-title">{t("common.appName")}</Typography>
        <Typography variant="body-small" className="mt-2">
          {t("common.appDescription")}
        </Typography>
        <div className="mt-4 flex items-center justify-center gap-2">
          <Badge variant="neutral">{t("demo.demoDataIndicator")}</Badge>
        </div>
        <div className="mt-6 flex justify-center gap-3">
          <Button
            variant="primary"
            size="md"
            disabled
            aria-label={t("navigation.overviewDisabledHint")}
            title={t("navigation.overviewDisabledHint")}
          >
            <Typography variant="body" as="span" className="text-inherit">
              {t("navigation.overview")}
            </Typography>
          </Button>
          <Link href="/workspace" aria-label={t("navigation.openWorkspace")}>
            <Button variant="secondary" size="md">
              <Typography variant="body" as="span" className="text-inherit">
                {t("navigation.workspace")}
              </Typography>
            </Button>
          </Link>
        </div>
      </Card>
    </main>
  );
}
