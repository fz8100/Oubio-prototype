"use client";

import React, { useEffect, useState } from "react";
import { Typography } from "./Typography";

type ToastVariant = "success" | "error" | "info";

interface ToastData {
  id: string;
  message: string;
  variant: ToastVariant;
}

interface ToastProps {
  toast: ToastData;
  onDismiss: (id: string) => void;
  duration?: number;
}

const variantStyles: Record<ToastVariant, string> = {
  success: "bg-semantic-green text-white",
  error: "bg-semantic-red text-white",
  info: "bg-accent text-white",
};

export function ToastItem({ toast, onDismiss, duration = 4000 }: ToastProps) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    requestAnimationFrame(() => setIsVisible(true));
    const timer = setTimeout(() => {
      setIsVisible(false);
      setTimeout(() => onDismiss(toast.id), 200);
    }, duration);
    return () => clearTimeout(timer);
  }, [toast.id, duration, onDismiss]);

  return (
    <div
      role="alert"
      className={`rounded-md px-4 py-3 text-[14px] shadow-popover transition-all duration-200 ${
        variantStyles[toast.variant]
      } ${isVisible ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"}`}
    >
      <Typography variant="body" as="span" className="text-white">
        <Typography variant="body" className="text-white">
          {toast.message}
        </Typography>
      </Typography>
    </div>
  );
}

export function ToastContainer({
  toasts,
  onDismiss,
}: {
  toasts: ToastData[];
  onDismiss: (id: string) => void;
}) {
  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2" aria-live="polite">
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

export type { ToastData, ToastVariant };
