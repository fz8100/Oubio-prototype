"use client";

import { Typography } from "@/components/ui/Typography";

/**
 * End frame shown at the conclusion of the Oubio demo recording.
 * Displays the canonical three-line branding: Oubio, tagline, and mission.
 */
export function OubioEndFrame() {
  return (
    <div className="flex min-h-[400px] flex-col items-center justify-center gap-4 px-6 text-center">
      <Typography
        variant="section-title"
        as="h1"
        className="text-[48px] font-bold tracking-tight text-accent"
      >
        Oubio
      </Typography>
      <Typography
        variant="body"
        as="p"
        className="max-w-md text-[18px] text-text-secondary"
      >
        The generative application workspace for SaaS.
      </Typography>
      <Typography
        variant="body-small"
        as="p"
        className="max-w-md text-[14px] text-text-tertiary"
      >
        From user intent to governed execution.
      </Typography>
    </div>
  );
}
