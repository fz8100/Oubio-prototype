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
import { UndoReceiptSurface } from "./UndoReceiptSurface";
import { DeleteReceiptSurface } from "./DeleteReceiptSurface";
import { TextSurface } from "./TextSurface";
import { CanvasSurfaceHeader } from "./CanvasSurfaceHeader";

interface CanvasRendererProps {
  doc: CanvasDocument;
  onFormSubmit?: (values: Record<string, string | number>) => void;
  onDeleteConfirm?: () => void;
  onDeleteCancel?: () => void;
  onUndo?: () => void;
  onViewInCrm?: (block: CanvasBlock) => void;
  onRetry?: () => void;
  onTaskClick?: (command: string) => void;
  onClearFilters?: () => void;
  onFormCancel?: () => void;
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
  onClearFilters,
  onFormCancel,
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
          title: t("canvas.invalidDocumentTitle"),
          explanation: t("canvas.invalidDocumentExplanation"),
          recoveryLabel: t("common.retry"),
          retryable: false,
        }}
      />
    );
  }

  if (doc.blocks.length === 0) return null;

  return (
    <div className="canvas-surface flex flex-col gap-4">
      <CanvasSurfaceHeader doc={doc} />
      {doc.blocks.map((block: CanvasBlock, index: number) => (
        <div
          key={block.id ?? index}
          className="canvas-block"
          style={{ animationDelay: `${index * 50}ms` }}
        >
          <BlockRenderer
            block={block}
            onFormSubmit={onFormSubmit}
            onFormCancel={onFormCancel}
            onDeleteConfirm={onDeleteConfirm}
            onDeleteCancel={onDeleteCancel}
            onUndo={onUndo}
            onViewInCrm={onViewInCrm}
            onRetry={onRetry}
            onTaskClick={onTaskClick}
            onClearFilters={onClearFilters}
            loading={loading}
          />
        </div>
      ))}
    </div>
  );
}

function BlockRenderer({
  block,
  onFormSubmit,
  onFormCancel,
  onDeleteConfirm,
  onDeleteCancel,
  onUndo,
  onViewInCrm,
  onRetry,
  onTaskClick,
  onClearFilters,
  loading,
}: {
  block: CanvasBlock;
  onFormSubmit?: (values: Record<string, string | number>) => void;
  onFormCancel?: () => void;
  onDeleteConfirm?: () => void;
  onDeleteCancel?: () => void;
  onUndo?: () => void;
  onViewInCrm?: (block: CanvasBlock) => void;
  onRetry?: () => void;
  onTaskClick?: (command: string) => void;
  onClearFilters?: () => void;
  loading?: boolean;
}) {
  switch (block.type) {
    case "metric_grid":
      return <MetricGridSurface block={block} />;
    case "data_table":
      return <DataTableSurface block={block} onClearFilters={onClearFilters} />;
    case "chart":
      return <ChartSurface block={block} />;
    case "form":
      return (
        <GeneratedFormSurface
          block={block}
          onSubmit={onFormSubmit}
          onCancel={onFormCancel}
          loading={loading}
        />
      );
    case "change_receipt":
      return (
        <ChangeReceiptSurface
          block={block}
          onUndo={onUndo}
          onViewInCrm={onViewInCrm ? () => onViewInCrm(block) : undefined}
        />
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
      return (
        <ManualReviewSurface
          block={block}
          onViewInCrm={onViewInCrm ? () => onViewInCrm(block) : undefined}
        />
      );
    case "undo_receipt":
      return (
        <UndoReceiptSurface
          block={block}
          onViewInCrm={onViewInCrm ? () => onViewInCrm(block) : undefined}
        />
      );
    case "delete_receipt":
      return (
        <DeleteReceiptSurface
          block={block}
          onUndo={onUndo}
          onViewInCrm={onViewInCrm ? () => onViewInCrm(block) : undefined}
        />
      );
    case "empty_state":
      return (
        <EmptyStateSurface block={block} onTaskClick={onTaskClick} disabled={loading} />
      );
    case "unsupported":
      return <UnsupportedSurface block={block} />;
    case "error":
      return <ErrorSurface block={block} onRetry={onRetry} />;
    case "text":
      return <TextSurface block={block} />;
    default:
      return assertNever(block);
  }
}

function assertNever(value: never): never {
  throw new Error(`Unhandled Canvas block: ${JSON.stringify(value)}`);
}
