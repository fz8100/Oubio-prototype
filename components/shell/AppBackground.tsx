import type { ReactNode } from "react";

interface AppBackgroundProps {
  children: ReactNode;
}

export function AppBackground({ children }: AppBackgroundProps) {
  return (
    <div className="min-h-screen bg-gradient-to-b from-page-start via-page-middle to-page-end">
      {children}
    </div>
  );
}
