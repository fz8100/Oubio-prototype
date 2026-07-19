import React from "react";
import { Typography } from "@/components/ui/Typography";

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
}

export function PageHeader({ eyebrow, title, subtitle, children }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-1 pb-6 sm:flex-row sm:items-center sm:justify-between">
      <div>
        {eyebrow && (
          <Typography variant="caption" className="mb-0.5">
            {eyebrow}
          </Typography>
        )}
        <Typography variant="page-title">{title}</Typography>
        {subtitle && (
          <Typography variant="body-small" className="mt-1">
            {subtitle}
          </Typography>
        )}
      </div>
      {children && <div className="flex items-center gap-3">{children}</div>}
    </div>
  );
}
