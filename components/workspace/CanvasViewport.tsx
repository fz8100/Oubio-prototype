"use client";

import React from "react";
import type { CanvasDocument } from "@/lib/canvas/schema";

interface CanvasViewportProps {
  document: CanvasDocument | null;
  children: React.ReactNode;
}

export function CanvasViewport({ children }: CanvasViewportProps) {
  return (
    <div
      className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6"
      role="region"
      aria-label="Oubio Canvas"
    >
      <div className="mx-auto max-w-7xl">{children}</div>
    </div>
  );
}
