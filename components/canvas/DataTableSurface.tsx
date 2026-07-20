"use client";

import React, { useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Typography } from "@/components/ui/Typography";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/crm/StatusBadge";
import { formatCentsCompact } from "@/lib/money";
import { formatDateShort } from "@/lib/dates";
import { t } from "@/locales";
import type { CanvasBlock } from "@/lib/canvas/blocks";

type TableRow = Record<string, string | number | null>;

interface Props {
  block: Extract<CanvasBlock, { type: "data_table" }>;
  onClearFilters?: () => void;
  isRowChanged?: (row: TableRow, index: number) => boolean;
}

const INITIAL_ROW_LIMIT = 10;

export function DataTableSurface({ block, onClearFilters, isRowChanged }: Props) {
  const [showAll, setShowAll] = useState(false);

  useEffect(() => setShowAll(false), [block.id]);

  const visibleRows = showAll ? block.rows : block.rows.slice(0, INITIAL_ROW_LIMIT);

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

      {block.activeFilters && block.activeFilters.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Typography variant="caption">{t("canvas.activeFilters")}:</Typography>
          {block.activeFilters.map((filter) => (
            <Typography
              key={filter.key}
              variant="caption"
              as="span"
              className="rounded-full bg-surface-selected px-2.5 py-0.5 font-medium text-accent"
            >
              {filter.label}
            </Typography>
          ))}
          {block.clearFiltersLabel && onClearFilters && (
            <Button variant="link" size="sm" onClick={onClearFilters}>
              {block.clearFiltersLabel}
            </Button>
          )}
        </div>
      )}

      {block.rows.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-border">
                {block.columns.map((column) => (
                  <th
                    key={column.key}
                    scope="col"
                    className={`sticky top-0 bg-surface px-3 py-2.5 text-[12px] font-medium uppercase tracking-wider text-text-secondary ${
                      column.align === "right" ? "text-right" : "text-left"
                    }`}
                  >
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row, index) => (
                <tr
                  key={index}
                  className={`canvas-table-row border-b border-border transition-colors hover:bg-surface-subtle ${
                    isRowChanged?.(row, index) ? "bg-green-soft" : ""
                  }`}
                  style={{ animationDelay: `${Math.min(index, 10) * 40}ms` }}
                >
                  {block.columns.map((column) => (
                    <td
                      key={column.key}
                      className={`px-3 py-2.5 text-[14px] text-text-primary ${
                        column.align === "right" ? "text-right" : "text-left"
                      }`}
                    >
                      <CellValue
                        value={row[column.key]}
                        format={column.format}
                        showAccountInitial={column.key === "accountName"}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Typography variant="body-small" className="py-8 text-center text-text-tertiary">
          {block.emptyMessage}
        </Typography>
      )}

      {block.rows.length > INITIAL_ROW_LIMIT && (
        <div className="mt-3 flex justify-center">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowAll((value) => !value)}
          >
            {showAll
              ? t("canvas.showFewer")
              : t("canvas.viewAllRows", { count: block.rows.length })}
          </Button>
        </div>
      )}

      {block.footer && (
        <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
          <Typography variant="body-small">{block.footer.label}</Typography>
          <Typography variant="body" className="font-medium">
            {block.footer.value}
          </Typography>
        </div>
      )}
    </Card>
  );
}

function CellValue({
  value,
  format,
  showAccountInitial,
}: {
  value: string | number | null | undefined;
  format?: string;
  showAccountInitial?: boolean;
}) {
  if (value === null || value === undefined) {
    return (
      <Typography variant="body-small" as="span" className="text-text-tertiary">
        {t("canvas.emptyCell")}
      </Typography>
    );
  }

  const text = String(value);
  if (format === "currency" && typeof value === "number") {
    return (
      <Typography variant="body" as="span" className="font-medium">
        {formatCentsCompact(value)}
      </Typography>
    );
  }
  if (format === "date") {
    return (
      <Typography variant="body-small" as="span">
        {formatDateShort(new Date(text))}
      </Typography>
    );
  }
  if (format === "status") return <StatusBadge status={text} />;
  if (showAccountInitial) {
    return (
      <span className="inline-flex items-center gap-2">
        <span
          className="flex h-7 w-7 items-center justify-center rounded-full bg-accent-soft text-[11px] font-medium text-accent"
          aria-hidden="true"
        >
          {text.charAt(0).toUpperCase()}
        </span>
        <Typography variant="body-small" as="span">
          {text}
        </Typography>
      </span>
    );
  }
  return (
    <Typography variant="body-small" as="span">
      {text}
    </Typography>
  );
}
