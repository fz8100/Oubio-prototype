import { describe, it, expect } from "vitest";
import { canvasDocumentSchema, canvasBlockSchema } from "@/lib/canvas/schema";

describe("CanvasDocument schema", () => {
  const validDoc = {
    id: "doc-1",
    requestLabel: "Show pending invoices",
    title: "Pending invoices",
    subtitle: "5 pending invoices totalling $29,600",
    status: "READY" as const,
    generatedAt: "2026-07-18T12:00:00.000Z",
    blocks: [
      {
        type: "metric_grid" as const,
        id: "block-1",
        columns: 3,
        metrics: [
          {
            label: "Pending count",
            value: "5",
            icon: "invoice",
          },
          {
            label: "Total amount",
            value: "$29,600",
            icon: "dollar",
          },
        ],
      },
    ],
  };

  it("accepts a valid document", () => {
    const result = canvasDocumentSchema.parse(validDoc);
    expect(result.id).toBe("doc-1");
    expect(result.blocks).toHaveLength(1);
  });

  it("accepts all 12 block types in a document", () => {
    const doc = {
      ...validDoc,
      blocks: [
        {
          type: "metric_grid" as const,
          id: "m1",
          columns: 2,
          metrics: [{ label: "Test", value: "1", icon: "invoice" as const }],
        },
        {
          type: "data_table" as const,
          id: "t1",
          columns: [{ key: "id", label: "ID" }],
          rows: [],
          emptyMessage: "None",
        },
        {
          type: "chart" as const,
          id: "c1",
          title: "Chart",
          chartType: "donut" as const,
          data: [],
          categoryKey: "k",
          series: [{ key: "s1", label: "S1", semantic: "neutral" as const }],
        },
        {
          type: "form" as const,
          id: "f1",
          title: "Form",
          operation: "create_invoice" as const,
          fields: [
            {
              name: "desc",
              label: "Description",
              fieldType: "text" as const,
              required: true,
            },
          ],
          submitLabel: "Create",
        },
        {
          type: "change_receipt" as const,
          id: "cr1",
          semantic: "success" as const,
          operation: "UPDATE" as const,
          title: "Updated",
          entityType: "Invoice" as const,
          entityLabel: "INV-001",
          fields: [],
          metadata: [],
          actionLogId: "log1",
          undoAvailable: true,
        },
        {
          type: "delete_confirmation" as const,
          id: "dc1",
          pendingActionId: "pa1",
          title: "Delete?",
          warning: "This will delete",
          entityType: "Invoice" as const,
          entityLabel: "INV-001",
          summaryFields: [],
          acknowledgementLabel: "I understand",
          confirmLabel: "Delete",
          cancelLabel: "Cancel",
          expiresAt: "2026-07-18T12:05:00.000Z",
        },
        {
          type: "manual_review" as const,
          id: "mr1",
          title: "Review",
          explanation: "Conflict",
          entityType: "Invoice" as const,
          entityLabel: "INV-001",
          actionTimestamp: "2026-07-18T12:00:00.000Z",
          expectedVersion: 2,
          currentVersion: 3,
          comparison: { beforeOubio: [], afterOubio: [], currentRecord: [] },
          changedAfterAction: [],
        },
        {
          type: "undo_receipt" as const,
          id: "ur1",
          title: "Undone",
          entityType: "Invoice" as const,
          entityLabel: "INV-001",
          restoredFields: [],
          actionLogId: "log1",
          restoredVersion: 3,
          restoredAt: "2026-07-18T12:00:00.000Z",
        },
        {
          type: "delete_receipt" as const,
          id: "dr1",
          title: "Deleted",
          entityType: "Invoice" as const,
          entityLabel: "INV-001",
          summaryFields: [],
          actionLogId: "log1",
          undoAvailable: true,
          prototypeNotice: "Local only",
        },
        {
          type: "empty_state" as const,
          id: "es1",
          title: "Welcome",
          description: "Start here",
          tasks: [
            {
              label: "Review",
              description: "Check invoices",
              icon: "table" as const,
              command: "Show pending",
            },
          ],
        },
        {
          type: "unsupported" as const,
          id: "u1",
          title: "Not supported",
          explanation: "Cannot do that",
          examples: [],
          recoveryLabel: "Try something else",
        },
        {
          type: "error" as const,
          id: "e1",
          code: "ERR_1",
          title: "Error",
          explanation: "Something broke",
          recoveryLabel: "Retry",
          retryable: true,
        },
      ],
    };
    const result = canvasDocumentSchema.parse(doc);
    expect(result.blocks).toHaveLength(12);
  });

  it("rejects unknown block type", () => {
    expect(() =>
      canvasBlockSchema.parse({
        type: "unknown_block",
        id: "x1",
      }),
    ).toThrow();
  });

  it("rejects missing required fields on metric_grid", () => {
    expect(() =>
      canvasBlockSchema.parse({
        type: "metric_grid",
        id: "m1",
        // missing columns and metrics
      }),
    ).toThrow();
  });

  it("rejects invalid metric semantic", () => {
    expect(() =>
      canvasBlockSchema.parse({
        type: "metric_grid",
        id: "m1",
        columns: 2,
        metrics: [{ label: "Test", value: "1", icon: "invoice", semantic: "invalid" }],
      }),
    ).toThrow();
  });

  it("rejects invalid canvas status", () => {
    expect(() =>
      canvasDocumentSchema.parse({
        ...validDoc,
        status: "INVALID_STATUS",
      }),
    ).toThrow();
  });

  it("requires a non-empty request label", () => {
    expect(() =>
      canvasDocumentSchema.parse({
        ...validDoc,
        requestLabel: "",
      }),
    ).toThrow();

    const { requestLabel: _requestLabel, ...missingLabel } = validDoc;
    expect(() => canvasDocumentSchema.parse(missingLabel)).toThrow();
  });

  it("rejects empty blocks array", () => {
    expect(() =>
      canvasDocumentSchema.parse({
        ...validDoc,
        blocks: [],
      }),
    ).toThrow();
  });

  it("rejects unapproved document and nested block fields", () => {
    expect(() =>
      canvasDocumentSchema.parse({
        ...validDoc,
        html: "<script>unsafe</script>",
      }),
    ).toThrow();

    expect(() =>
      canvasBlockSchema.parse({
        ...validDoc.blocks[0],
        jsx: "<Unsafe />",
      }),
    ).toThrow();
  });

  it("accepts data_table with activeFilters and footer", () => {
    const block = {
      type: "data_table" as const,
      id: "t1",
      title: "Invoices",
      columns: [{ key: "id", label: "ID" }],
      rows: [{ id: "1", amount: 100 }],
      emptyMessage: "None",
      activeFilters: [{ key: "status", label: "Overdue" }],
      clearFiltersLabel: "Clear",
      footer: { label: "Total", value: "$100" },
    };
    const result = canvasBlockSchema.parse(block);
    expect(result.type).toBe("data_table");
    if (result.type === "data_table") {
      expect(result.activeFilters).toHaveLength(1);
      expect(result.footer?.value).toBe("$100");
    }
  });

  it("accepts chart with summary", () => {
    const block = {
      type: "chart" as const,
      id: "c1",
      title: "Comparison",
      chartType: "bar" as const,
      data: [{ name: "Paid", amount: 100 }],
      categoryKey: "name",
      series: [{ key: "amount", label: "Amount", semantic: "positive" as const }],
      summary: "Paid invoices represent 65%",
    };
    const result = canvasBlockSchema.parse(block);
    expect(result.type).toBe("chart");
    if (result.type === "chart") {
      expect(result.summary).toBe("Paid invoices represent 65%");
    }
  });
});
