import React from "react";
import { IconSidebar } from "@/components/shell/IconSidebar";

interface AppShellProps {
  topBar: React.ReactNode;
  children: React.ReactNode;
}

export function AppShell({ topBar, children }: AppShellProps) {
  return (
    <div className="mx-auto flex min-h-[calc(100vh-48px)] max-w-[1920px] overflow-hidden rounded-xl bg-app-bg shadow-shell">
      <IconSidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        {topBar}
        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  );
}
