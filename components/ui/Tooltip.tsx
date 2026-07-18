"use client";

import React from "react";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import { Typography } from "./Typography";

interface TooltipProps {
  content: string;
  children: React.ReactElement;
  delay?: number;
}

export function Tooltip({ content, children, delay = 300 }: TooltipProps) {
  return (
    <TooltipPrimitive.Provider delayDuration={delay}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content
            sideOffset={8}
            className="z-50 rounded-md bg-accent px-2.5 py-1.5 text-white shadow-popover"
          >
            <Typography variant="caption" as="span" className="text-white">
              {content}
            </Typography>
            <TooltipPrimitive.Arrow className="fill-accent" />
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
}
