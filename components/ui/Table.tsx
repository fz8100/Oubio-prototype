"use client";

import React from "react";
import { Typography } from "./Typography";

interface Column<T> {
  id: string;
  label: string;
  align?: "left" | "right";
  cell: (row: T) => React.ReactNode;
}

export interface TableProps<T> {
  columns: Column<T>[];
  rows: T[];
  getRowId: (row: T, index: number) => string;
  emptyMessage: string;
  onRowClick?: (row: T) => void;
  className?: string;
  rowAttrs?: (row: T) => Record<string, string | boolean>;
}

export function DataTable<T>(props: TableProps<T>) {
  return <Table {...props} />;
}

export function Table<T>({
  columns,
  rows,
  getRowId,
  emptyMessage,
  onRowClick,
  className = "",
  rowAttrs,
}: TableProps<T>) {
  if (rows.length === 0) {
    return (
      <Typography variant="body-small" className="py-8 text-center text-text-tertiary">
        {emptyMessage}
      </Typography>
    );
  }

  return (
    <div className={`overflow-x-auto ${className}`}>
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-border">
            {columns.map((column) => (
              <th
                key={column.id}
                scope="col"
                className={`px-3 py-2.5 ${column.align === "right" ? "text-right" : "text-left"}`}
              >
                <Typography
                  variant="caption"
                  as="span"
                  className="font-medium uppercase tracking-wider text-text-secondary"
                >
                  {column.label}
                </Typography>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr
              key={getRowId(row, index)}
              {...(rowAttrs ? rowAttrs(row) : {})}
              className={`border-b border-border transition-colors duration-150 ${onRowClick ? "cursor-pointer hover:bg-surface-subtle" : ""}`}
              onClick={() => onRowClick?.(row)}
              tabIndex={onRowClick ? 0 : undefined}
              onKeyDown={
                onRowClick
                  ? (event) => {
                      if (
                        (event.key === "Enter" || event.key === " ") &&
                        event.target === event.currentTarget
                      ) {
                        event.preventDefault();
                        onRowClick(row);
                      }
                    }
                  : undefined
              }
            >
              {columns.map((column) => (
                <td
                  key={column.id}
                  className={`px-3 py-2.5 text-[14px] text-text-primary ${column.align === "right" ? "text-right" : "text-left"}`}
                >
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
