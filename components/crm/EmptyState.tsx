import React from "react";
import { Typography } from "@/components/ui/Typography";
import { Inbox } from "lucide-react";

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}

export function EmptyState({ title, description, icon, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="mb-4 text-text-tertiary">
        {icon ?? <Inbox className="h-12 w-12" />}
      </div>
      <Typography variant="card-title">{title}</Typography>
      {description && (
        <Typography variant="body-small" className="mt-2 max-w-sm">
          {description}
        </Typography>
      )}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
