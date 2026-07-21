import { cookies } from "next/headers";
import { Typography } from "@/components/ui/Typography";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { t } from "@/locales";
import { SESSION_COOKIE_NAME } from "@/lib/cookies/session";
import { sessionStore } from "@/lib/session";
import { StartDemoButton } from "@/components/home/StartDemoButton";
import { ResumeDemoButton } from "@/components/home/ResumeDemoButton";

export default async function HomePage() {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
  const hasSession = sessionId ? sessionStore.get(sessionId) !== undefined : false;

  return (
    <main className="flex min-h-[calc(100vh-48px)] items-center justify-center p-6">
      <Card padding="lg" className="w-full max-w-md text-center">
        <Typography variant="page-title">{t("common.appName")}</Typography>
        <Typography variant="body-small" className="mt-2">
          {t("common.appDescription")}
        </Typography>
        <div className="mt-4 flex items-center justify-center gap-2">
          <Badge variant="neutral">{t("demo.demoDataIndicator")}</Badge>
          <Badge variant="info">{t("demo.sessionIsolated")}</Badge>
        </div>
        <div className="mt-6 flex justify-center gap-3">
          {hasSession ? <ResumeDemoButton /> : <StartDemoButton />}
        </div>
      </Card>
    </main>
  );
}
