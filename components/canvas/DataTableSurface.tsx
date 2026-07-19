"use client";

import React from "react";
import { Card } from "@/components/ui/Card";
import { Typography } from "@/components/ui/Typography";
import { StatusBadge } from "@/components/crm/StatusBadge";
import { formatCentsCompact } from "@/lib/money";
import { formatDateShort } from "@/lib/dates";
import { t } from "@/locales";
import type { CanvasBlock } from "@/lib/canvas/blocks";

interface Props {
  block: Extract<CanvasBlock, { type: "data_table" }>;
}

export function DataTableSurface({ block }: Props) {
  return (
    <Card padding="md">
      {block.title && (
        <Typography variant="card-title" className="mb-1">
          {block.title}
        </Typography>
      )}
      {block.subtitle && (
        <Typography variant="body-small" className="mb-3">
          {block.subtitle}
        </Typography>
      )}

      {/* Active filters */}
      {block.activeFilters && block.activeFilters.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Typography variant="caption">{t("canvas.activeFilters")}:</Typography>
          {block.activeFilters.map((f) => (
            <span
              key={f.key}
              className="rounded-full bg-surface-selected px-2.5 py-0.5 text-[12px] font-medium text-accent"
            >
              {f.label}
            </span>
          ))}
          {block.clearFiltersLabel && (
            <button className="text-[12px] text-semantic-blue underline hover:no-underline">
              {block.clearFiltersLabel}
            </button>
          )}
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border">
              {block.columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={`sticky top-0 bg-surface px-3 py-2.5 text-[12px] font-medium uppercase tracking-wider text-text-secondary ${
                    col.align === "right" ? "text-right" : "text-left"
                  }`}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row, i) => (
              <tr
                key={i}
                className="border-b border-border transition-colors hover:bg-surface-subtle"
              >
                {block.columns.map((col) => (
                  <td
                    key={col.key}
                    className={`px-3 py-2.5 text-[14px] text-text-primary ${
                      col.align === "right" ? "text-right" : "text-left"
                    }`}
                  >
                    <CellValue value={row[col.key]} format={col.format} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Footer */}
      {block.footer && (
        <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
          <Typography variant="body-small">{block.footer.label}</Typography>
          <Typography variant="body" className="font-medium">
            {block.footer.value}
          </Typography>
        </div>
      )}

      {block.rows.length === 0 && (
        <Typography variant="body-small" className="py-8 text-center text-text-tertiary">
          {block.emptyMessage}
        </Typography>
      )}
    </Card>
  );
}

function CellValue({
  value,
  format,
}: {
  value: string | number | null | undefined;
  format?: string;
}) {
  if (value === null || value === undefined)
    return <span className="text-text-tertiary">—</span>;

  const str = String(value);

  if (format === "currency" && typeof value === "number") {
    return <span className="font-medium">{formatCentsCompact(value)}</span>;
  }
  if (format === "date") {
    return <span>{formatDateShort(new Date(str))}</span>;
  }
  if (format === "status") {
    return <StatusBadge status={str} />;
  }

  return <span>{str}</span>;
}
