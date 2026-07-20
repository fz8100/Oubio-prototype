"use client";

import React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { Button } from "./Button";
import { Typography } from "./Typography";

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  closeLabel: string;
  children: React.ReactNode;
  description?: string;
  width?: string;
  position?: "center" | "right";
  restoreFocusRef?: React.RefObject<HTMLElement | null>;
}

export function Dialog({
  open,
  onClose,
  title,
  closeLabel,
  children,
  description,
  width = "w-full max-w-[640px]",
  position = "center",
  restoreFocusRef,
}: DialogProps) {
  const positionClass =
    position === "right"
      ? "right-0 top-0 h-dvh rounded-none"
      : "left-1/2 top-1/2 max-h-[85vh] -translate-x-1/2 -translate-y-1/2 rounded-xl";
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm" />
        <DialogPrimitive.Content
          onCloseAutoFocus={(event) => {
            if (!restoreFocusRef?.current) return;
            event.preventDefault();
            restoreFocusRef.current.focus();
          }}
          className={`motion-safe:animate-in fixed z-50 overflow-y-auto bg-surface p-6 shadow-popover transition-[transform,opacity] duration-200 focus:outline-none ${positionClass} ${width}`}
        >
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <DialogPrimitive.Title asChild>
                <Typography variant="section-title" as="h2">
                  {title}
                </Typography>
              </DialogPrimitive.Title>
              {description && (
                <DialogPrimitive.Description asChild>
                  <Typography variant="body-small" className="mt-1">
                    {description}
                  </Typography>
                </DialogPrimitive.Description>
              )}
            </div>
            <DialogPrimitive.Close asChild>
              <Button
                variant="ghost"
                size="sm"
                aria-label={closeLabel}
                className="min-w-11 px-0"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </Button>
            </DialogPrimitive.Close>
          </div>
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
