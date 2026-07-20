import React, { type PropsWithChildren } from "react";
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CanvasRenderer } from "@/components/canvas/CanvasRenderer";
import { canvasDocumentSchema, type CanvasDocument } from "@/lib/canvas/schema";

vi.mock("recharts", () => {
  const Container = ({ children }: PropsWithChildren) => <div>{children}</div>;
  const Element = () => <div />;
  return {
    ResponsiveContainer: Container,
    PieChart: Container,
    Pie: Container,
    Cell: Element,
    BarChart: Container,
    Bar: Element,
    LineChart: Container,
    Line: Element,
    XAxis: Element,
    YAxis: Element,
    CartesianGrid: Element,
    Tooltip: Element,
    Legend: Element,
  };
});

const generatedAt = "2026-07-18T12:00:00.000Z";

function allBlocksDocument(): CanvasDocument {
  return canvasDocumentSchema.parse({
    id: "all-blocks",
    requestLabel: "Render registered blocks",
    title: "Canvas fixtures",
    status: "READY",
    generatedAt,
    blocks: [
      {
        type: "metric_grid",
        id: "metrics",
        columns: 3,
        metrics: [{ label: "Pending", value: "5", icon: "invoice" }],
      },
      {
        type: "data_table",
        id: "table",
        title: "Invoice rows",
        columns: [
          { key: "accountName", label: "Account" },
          { key: "amount", label: "Amount", format: "currency" },
        ],
        rows: Array.from({ length: 11 }, (_, index) => ({
          accountName: `Account ${index + 1}`,
          amount: 100_00 + index,
        })),
        emptyMessage: "No rows",
        activeFilters: [{ key: "status", label: "Pending" }],
        clearFiltersLabel: "Clear filters",
      },
      {
        type: "chart",
        id: "chart",
        title: "Receivables",
        chartType: "donut",
        data: [{ name: "Paid", amount: 25_300_00 }],
        categoryKey: "name",
        series: [{ key: "amount", label: "Amount", semantic: "positive" }],
      },
      {
        type: "form",
        id: "form",
        title: "Create invoice",
        operation: "create_invoice",
        fields: [
          {
            name: "description",
            label: "Description",
            fieldType: "textarea",
            required: true,
            helpText: "Describe the work",
          },
          {
            name: "status",
            label: "Status",
            fieldType: "select",
            required: true,
            value: "Draft",
            options: [{ label: "Draft", value: "Draft" }],
          },
        ],
        submitLabel: "Create",
        secondaryLabel: "Cancel",
      },
      {
        type: "change_receipt",
        id: "change",
        semantic: "success",
        operation: "UPDATE",
        title: "Invoice updated",
        entityType: "Invoice",
        entityLabel: "INV-1",
        fields: [{ label: "Status", before: "Pending", after: "Paid" }],
        metadata: [{ label: "Completed", value: "July 18, 2026" }],
        actionLogId: "log-1",
        undoAvailable: true,
      },
      {
        type: "delete_confirmation",
        id: "delete-confirm",
        pendingActionId: "pending-1",
        title: "Delete invoice?",
        warning: "Review before deleting.",
        entityType: "Invoice",
        entityLabel: "INV-2",
        summaryFields: [{ label: "Amount", value: "$100" }],
        acknowledgementLabel: "I understand",
        confirmLabel: "Delete",
        cancelLabel: "Cancel deletion",
        expiresAt: "2026-07-18T12:05:00.000Z",
      },
      {
        type: "manual_review",
        id: "review",
        title: "Review required",
        explanation: "The record changed.",
        entityType: "Invoice",
        entityLabel: "INV-3",
        actionTimestamp: generatedAt,
        expectedVersion: 2,
        currentVersion: 3,
        comparison: { beforeOubio: [], afterOubio: [], currentRecord: [] },
        changedAfterAction: [
          { field: "Amount", oubioValue: "$100", currentValue: "$120" },
        ],
      },
      {
        type: "undo_receipt",
        id: "undo",
        title: "Change undone",
        entityType: "Invoice",
        entityLabel: "INV-4",
        restoredFields: [{ label: "Status", from: "Paid", restoredTo: "Pending" }],
        actionLogId: "log-2",
        restoredVersion: 3,
        restoredAt: generatedAt,
      },
      {
        type: "delete_receipt",
        id: "delete-receipt",
        title: "Invoice deleted",
        entityType: "Invoice",
        entityLabel: "INV-5",
        summaryFields: [{ label: "Amount", value: "$100" }],
        actionLogId: "log-3",
        undoAvailable: true,
        prototypeNotice: "Local deletion only.",
      },
      {
        type: "empty_state",
        id: "empty",
        title: "Start here",
        description: "Choose a task.",
        tasks: [
          {
            label: "Review invoices",
            description: "Open a table",
            icon: "table",
            command: "Show pending invoices",
          },
        ],
      },
      {
        type: "unsupported",
        id: "unsupported",
        title: "Not supported",
        explanation: "Choose another request.",
        examples: ["Show pending invoices"],
        recoveryLabel: "Try an example.",
      },
      {
        type: "error",
        id: "error",
        code: "TEST_ERROR",
        title: "Request failed",
        explanation: "Try the request again.",
        recoveryLabel: "Retry",
        retryable: true,
      },
    ],
  });
}

describe("Canvas renderer", () => {
  it("renders and operates all 12 registered block surfaces", () => {
    const callbacks = {
      onFormSubmit: vi.fn(),
      onFormCancel: vi.fn(),
      onDeleteConfirm: vi.fn(),
      onDeleteCancel: vi.fn(),
      onUndo: vi.fn(),
      onRetry: vi.fn(),
      onTaskClick: vi.fn(),
      onClearFilters: vi.fn(),
    };
    render(<CanvasRenderer doc={allBlocksDocument()} {...callbacks} />);

    for (const text of [
      "Canvas fixtures",
      "Invoice rows",
      "Receivables",
      "Create invoice",
      "Invoice updated",
      "Delete invoice?",
      "Review required",
      "Change undone",
      "Invoice deleted",
      "Start here",
      "Not supported",
      "Request failed",
    ]) {
      expect(screen.getByText(text, { exact: true })).toBeInTheDocument();
    }

    expect(screen.queryByText("Account 11")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "View all 11 rows" }));
    expect(screen.getByText("Account 11")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(callbacks.onClearFilters).toHaveBeenCalledOnce();

    fireEvent.change(screen.getByLabelText("Description"), {
      target: { value: "Onboarding support" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    expect(callbacks.onFormSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ description: "Onboarding support" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(callbacks.onFormCancel).toHaveBeenCalledOnce();

    const deleteCancel = screen.getByRole("button", { name: "Cancel deletion" });
    expect(deleteCancel).toHaveFocus();
    fireEvent.click(screen.getByLabelText("I understand"));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(callbacks.onDeleteConfirm).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: /^Review invoices/ }));
    expect(callbacks.onTaskClick).toHaveBeenCalledWith("Show pending invoices");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(callbacks.onRetry).toHaveBeenCalledOnce();
  });

  it.each([
    "READY",
    "AWAITING_INPUT",
    "AWAITING_CONFIRMATION",
    "SUCCESS",
    "REVIEW_REQUIRED",
    "ERROR",
  ] as const)("renders the %s document status", (status) => {
    const document = canvasDocumentSchema.parse({
      id: `status-${status}`,
      requestLabel: "Status fixture",
      title: `${status} fixture`,
      status,
      generatedAt,
      blocks: [
        {
          type: "empty_state",
          id: "empty",
          title: "Fixture",
          description: "Status content",
          tasks: [
            {
              label: "Review",
              description: "Review records",
              icon: "table",
              command: "Review records",
            },
          ],
        },
      ],
    });
    render(<CanvasRenderer doc={document} />);
    expect(screen.getByText(status, { exact: true })).toBeInTheDocument();
  });

  it("renders a safe registered error for an unknown block", () => {
    const invalidDocument = {
      ...allBlocksDocument(),
      blocks: [{ type: "model_component", id: "unsafe" }],
    } as unknown as CanvasDocument;
    render(<CanvasRenderer doc={invalidDocument} />);
    expect(screen.getByText("Invalid document", { exact: true })).toBeInTheDocument();
    expect(screen.queryByText("model_component")).not.toBeInTheDocument();
  });
});
