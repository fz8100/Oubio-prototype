"use client";

import React from "react";
import type { CanvasDocument } from "@/lib/canvas/schema";

interface CanvasViewportProps {
  document: CanvasDocument | null;
  children: React.ReactNode;
}

export function CanvasViewport({ document, children }: CanvasViewportProps) {
  return (
    <div
      className="flex-1 overflow-y-auto px-6 py-6"
      role="region"
      aria-label="Oubio Canvas"
      aria-live={document ? "polite" : undefined}
    >
      <div className="mx-auto max-w-5xl xl:max-w-6xl">{children}</div>
    </div>
  );
}
