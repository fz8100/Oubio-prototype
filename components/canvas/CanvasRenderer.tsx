"use client";

import React from "react";
import { canvasDocumentSchema, type CanvasDocument } from "@/lib/canvas/schema";
import type { CanvasBlock } from "@/lib/canvas/blocks";
import { t } from "@/locales";

import { MetricGridSurface } from "./MetricGridSurface";
import { DataTableSurface } from "./DataTableSurface";
import { ChartSurface } from "./ChartSurface";
import { GeneratedFormSurface } from "./GeneratedFormSurface";
import { ChangeReceiptSurface } from "./ChangeReceiptSurface";
import { DeleteConfirmationSurface } from "./DeleteConfirmationSurface";
import { ManualReviewSurface } from "./ManualReviewSurface";
import { UnsupportedSurface } from "./UnsupportedSurface";
import { ErrorSurface } from "./ErrorSurface";
import { EmptyStateSurface } from "./EmptyStateSurface";
import { CanvasSurfaceHeader } from "./CanvasSurfaceHeader";

interface CanvasRendererProps {
  doc: CanvasDocument;
  onFormSubmit?: (values: Record<string, string | number>) => void;
  onDeleteConfirm?: () => void;
  onDeleteCancel?: () => void;
  onUndo?: () => void;
  onViewInCrm?: () => void;
  onRetry?: () => void;
  onTaskClick?: (command: string) => void;
  loading?: boolean;
}

export function CanvasRenderer({
  doc,
  onFormSubmit,
  onDeleteConfirm,
  onDeleteCancel,
  onUndo,
  onViewInCrm,
  onRetry,
  onTaskClick,
  loading,
}: CanvasRendererProps) {
  // Validate document before rendering
  const parsed = canvasDocumentSchema.safeParse(doc);
  if (!parsed.success) {
    return (
      <ErrorSurface
        block={{
          type: "error",
          id: "validation-error",
          code: "DOCUMENT_INVALID",
          title: "Invalid document",
          explanation: "The Canvas document failed validation.",
          recoveryLabel: t("common.retry"),
          retryable: false,
        }}
      />
    );
  }

  if (doc.blocks.length === 0) return null;

  return (
    <div className="canvas-block flex flex-col gap-4">
      <CanvasSurfaceHeader doc={doc} />
      {doc.blocks.map((block: CanvasBlock, index: number) => (
        <BlockRenderer
          key={block.id ?? index}
          block={block}
          onFormSubmit={onFormSubmit}
          onDeleteConfirm={onDeleteConfirm}
          onDeleteCancel={onDeleteCancel}
          onUndo={onUndo}
          onViewInCrm={onViewInCrm}
          onRetry={onRetry}
          onTaskClick={onTaskClick}
          loading={loading}
        />
      ))}
    </div>
  );
}

function BlockRenderer({
  block,
  onFormSubmit,
  onDeleteConfirm,
  onDeleteCancel,
  onUndo,
  onViewInCrm,
  onRetry,
  onTaskClick,
  loading,
}: {
  block: CanvasBlock;
  onFormSubmit?: (values: Record<string, string | number>) => void;
  onDeleteConfirm?: () => void;
  onDeleteCancel?: () => void;
  onUndo?: () => void;
  onViewInCrm?: () => void;
  onRetry?: () => void;
  onTaskClick?: (command: string) => void;
  loading?: boolean;
}) {
  switch (block.type) {
    case "metric_grid":
      return <MetricGridSurface block={block} />;
    case "data_table":
      return <DataTableSurface block={block} />;
    case "chart":
      return <ChartSurface block={block} />;
    case "form":
      return (
        <GeneratedFormSurface block={block} onSubmit={onFormSubmit} loading={loading} />
      );
    case "change_receipt":
      return (
        <ChangeReceiptSurface block={block} onUndo={onUndo} onViewInCrm={onViewInCrm} />
      );
    case "delete_confirmation":
      return (
        <DeleteConfirmationSurface
          block={block}
          onConfirm={onDeleteConfirm}
          onCancel={onDeleteCancel}
          loading={loading}
        />
      );
    case "manual_review":
      return <ManualReviewSurface block={block} onViewInCrm={onViewInCrm} />;
    case "undo_receipt":
      return <div />; // placeholder — Sprint 10
    case "delete_receipt":
      return <div />; // placeholder — Sprint 12
    case "empty_state":
      return <EmptyStateSurface block={block} onTaskClick={onTaskClick} />;
    case "unsupported":
      return <UnsupportedSurface block={block} />;
    case "error":
      return <ErrorSurface block={block} onRetry={onRetry} />;
    default:
      return (
        <ErrorSurface
          block={{
            type: "error",
            id: "unknown-block",
            code: "UNKNOWN_BLOCK",
            title: "Unknown block type",
            explanation: `The block type "${(block as { type: string }).type}" is not recognized.`,
            recoveryLabel: t("common.retry"),
            retryable: false,
          }}
        />
      );
  }
}
