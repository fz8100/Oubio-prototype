import { describe, it, expect } from "vitest";
import { plannerResultSchema } from "@/lib/planner/schema";

describe("PlannerResult schema", () => {
  it("accepts QUERY_INVOICES with status filter", () => {
    const result = plannerResultSchema.parse({
      intent: "QUERY_INVOICES",
      operation: "list_invoices",
      arguments: { status: "Pending" },
      presentationKey: "invoice_status_summary",
      humanReadable: "Show pending invoices",
    });
    expect(result.intent).toBe("QUERY_INVOICES");
  });

  it("accepts QUERY_INVOICES with minimum amount", () => {
    const result = plannerResultSchema.parse({
      intent: "QUERY_INVOICES",
      operation: "list_invoices",
      arguments: { minimumAmountCents: 500000 },
      presentationKey: "invoice_list",
      humanReadable: "Show invoices over $5,000",
    });
    expect(result.intent).toBe("QUERY_INVOICES");
    if (result.intent === "QUERY_INVOICES") {
      expect(result.arguments.minimumAmountCents).toBe(500000);
    }
  });

  it("accepts COMPARE_INVOICES", () => {
    const result = plannerResultSchema.parse({
      intent: "COMPARE_INVOICES",
      operation: "compare_invoice_statuses",
      arguments: { statuses: ["Paid", "Overdue"] },
      presentationKey: "invoice_comparison",
      humanReadable: "Compare paid and overdue",
    });
    expect(result.intent).toBe("COMPARE_INVOICES");
  });

  it("accepts CREATE_INVOICE_FORM with prefilled values", () => {
    const result = plannerResultSchema.parse({
      intent: "CREATE_INVOICE_FORM",
      operation: "prepare_invoice_create",
      arguments: {
        accountName: "Northstar Labs",
        amountCents: 850000,
        dueAt: "2026-08-15",
        description: "Onboarding support",
      },
      presentationKey: "invoice_create_form",
      humanReadable: "Create invoice for Northstar Labs",
    });
    expect(result.intent).toBe("CREATE_INVOICE_FORM");
    if (result.intent === "CREATE_INVOICE_FORM") {
      expect(result.arguments.amountCents).toBe(850000);
    }
  });

  it("accepts UPDATE_INVOICE", () => {
    const result = plannerResultSchema.parse({
      intent: "UPDATE_INVOICE",
      operation: "update_invoice",
      arguments: {
        invoiceNumber: "INV-2026-1047",
        changes: { status: "Paid" },
      },
      presentationKey: "invoice_action_receipt",
      humanReadable: "Mark INV-2026-1047 as paid",
    });
    expect(result.intent).toBe("UPDATE_INVOICE");
    if (result.intent === "UPDATE_INVOICE") {
      expect(result.arguments.invoiceNumber).toBe("INV-2026-1047");
    }
  });

  it("accepts DELETE_INVOICE", () => {
    const result = plannerResultSchema.parse({
      intent: "DELETE_INVOICE",
      operation: "prepare_invoice_delete",
      arguments: { invoiceNumber: "INV-2026-1052" },
      presentationKey: "invoice_delete_confirmation",
      humanReadable: "Delete INV-2026-1052",
    });
    expect(result.intent).toBe("DELETE_INVOICE");
  });

  it("accepts UNDO", () => {
    const result = plannerResultSchema.parse({
      intent: "UNDO",
      operation: "undo_last",
      arguments: {},
      presentationKey: "undo_result",
      humanReadable: "Undo last action",
    });
    expect(result.intent).toBe("UNDO");
  });

  it("accepts UNDO with specific actionLogId", () => {
    const result = plannerResultSchema.parse({
      intent: "UNDO",
      operation: "undo_action",
      arguments: { actionLogId: "abc123" },
      presentationKey: "undo_result",
      humanReadable: "Undo specific action",
    });
    if (result.intent === "UNDO") {
      expect(result.arguments.actionLogId).toBe("abc123");
    }
  });

  it("accepts UNKNOWN", () => {
    const result = plannerResultSchema.parse({
      intent: "UNKNOWN",
      operation: "none",
      arguments: {},
      presentationKey: "unsupported",
      humanReadable: "The request is not supported",
    });
    expect(result.intent).toBe("UNKNOWN");
  });

  it("rejects extra operation", () => {
    expect(() =>
      plannerResultSchema.parse({
        intent: "QUERY_INVOICES",
        operation: "delete_everything",
        arguments: {},
        presentationKey: "invoice_list",
        humanReadable: "Bad",
      }),
    ).toThrow();
  });

  it("rejects unrecognized intent", () => {
    expect(() =>
      plannerResultSchema.parse({
        intent: "SEND_EMAIL",
        operation: "none",
        arguments: {},
        presentationKey: "unsupported",
        humanReadable: "Bad",
      }),
    ).toThrow();
  });

  it("rejects extra arguments in unknown intent", () => {
    expect(() =>
      plannerResultSchema.parse({
        intent: "UNKNOWN",
        operation: "none",
        arguments: { extraField: "should not exist" },
        presentationKey: "unsupported",
        humanReadable: "Bad",
      }),
    ).toThrow();
  });

  it("rejects unapproved root and nested fields", () => {
    expect(() =>
      plannerResultSchema.parse({
        intent: "DELETE_INVOICE",
        operation: "prepare_invoice_delete",
        arguments: { invoiceNumber: "INV-2026-1052", sql: "DELETE FROM Invoice" },
        presentationKey: "invoice_delete_confirmation",
        humanReadable: "Delete invoice",
        executableUrl: "/internal/delete-all",
      }),
    ).toThrow();
  });

  it("rejects impossible calendar dates", () => {
    expect(() =>
      plannerResultSchema.parse({
        intent: "CREATE_INVOICE_FORM",
        operation: "prepare_invoice_create",
        arguments: { dueAt: "2026-02-30" },
        presentationKey: "invoice_create_form",
        humanReadable: "Create invoice",
      }),
    ).toThrow();
  });

  it("rejects empty humanReadable", () => {
    expect(() =>
      plannerResultSchema.parse({
        intent: "UNKNOWN",
        operation: "none",
        arguments: {},
        presentationKey: "unsupported",
        humanReadable: "",
      }),
    ).toThrow();
  });
});
