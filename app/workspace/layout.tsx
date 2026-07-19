import React from "react";
import { AppShell } from "@/components/crm/AppShell";
import { TopBar } from "@/components/shell/TopBar";

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return <AppShell topBar={<TopBar variant="workspace" />}>{children}</AppShell>;
}
