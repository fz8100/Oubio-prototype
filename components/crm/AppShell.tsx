import React from "react";
import { IconSidebar } from "@/components/shell/IconSidebar";
import { AppBackground } from "@/components/shell/AppBackground";
import { ResetDemoButton } from "@/components/shell/ResetDemoButton";
import { isSessionIsolated } from "@/lib/is-session-isolated";

interface AppShellProps {
  topBar: React.ReactNode;
  children: React.ReactNode;
  contentMode?: "page" | "workspace";
}

/**
 * Shared application shell used by both CRM and Workspace routes.
 * The outer `px-6 md:px-9` provides the 24-36px desktop frame per S02-015.
 * No artificial max-width — the shell occupies all available width.
 */
export function AppShell({ topBar, children, contentMode = "page" }: AppShellProps) {
  return (
    <AppBackground>
      <div
        className={
          contentMode === "workspace"
            ? "h-dvh p-0 sm:p-6 md:px-8 md:py-8"
            : "min-h-screen p-0 sm:p-6 md:px-8 md:py-8"
        }
      >
        <div
          className={
            contentMode === "workspace"
              ? "flex h-full overflow-hidden bg-app-bg shadow-shell sm:rounded-xl"
              : "flex min-h-screen overflow-hidden bg-app-bg shadow-shell sm:min-h-[calc(100vh-48px)] sm:rounded-xl"
          }
        >
          <IconSidebar />
          <div className="flex flex-1 flex-col overflow-hidden">
            {topBar}
            <main
              className={
                contentMode === "workspace"
                  ? "flex min-h-0 flex-1 flex-col overflow-hidden"
                  : "flex-1 overflow-y-auto p-6"
              }
            >
              {children}
            </main>
            {isSessionIsolated() && contentMode !== "workspace" && (
              <footer className="flex justify-end border-t border-border px-6 py-2">
                <ResetDemoButton />
              </footer>
            )}
          </div>
        </div>
      </div>
    </AppBackground>
  );
}
