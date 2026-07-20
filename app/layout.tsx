import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { t } from "@/locales";
import { getEnv } from "@/lib/env";
import { Providers } from "./providers";
import { DemoSandboxIndicator } from "@/components/shell/DemoSandboxIndicator";
import "./globals.css";

const env = getEnv();

export const metadata: Metadata = {
  title: t("common.metaTitle"),
  description: t("common.metaDescription"),
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={GeistSans.className}>
      <body className="min-h-screen bg-gradient-to-b from-page-start via-page-middle to-page-end text-text-primary">
        <Providers>
          {children}
          {env.FOUNDER_SANDBOX && <DemoSandboxIndicator />}
        </Providers>
      </body>
    </html>
  );
}
