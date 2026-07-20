import { describe, it, expect } from "vitest";
import { parseDemoCommand } from "@/lib/demo-parser";

describe("parseDemoCommand", () => {
  it("parses exact Scenario A command", () => {
    const r = parseDemoCommand("How many invoices are pending?");
    expect(r.intent).toBe("QUERY_INVOICES");
    expect(r.presentationKey).toBe("invoice_status_summary");
    expect(r.arguments).toEqual({ status: "Pending" });
  });

  it('parses "Show pending invoices"', () => {
    const r = parseDemoCommand("Show pending invoices");
    expect(r.intent).toBe("QUERY_INVOICES");
  });

  it('parses "Pending invoices"', () => {
    const r = parseDemoCommand("Pending invoices");
    expect(r.intent).toBe("QUERY_INVOICES");
  });

  it("parses semantically similar with extra whitespace", () => {
    const r = parseDemoCommand("  how   many  invoices  are  pending?  ");
    expect(r.intent).toBe("QUERY_INVOICES");
  });

  it("parses uppercase variant", () => {
    const r = parseDemoCommand("HOW MANY INVOICES ARE PENDING?");
    expect(r.intent).toBe("QUERY_INVOICES");
  });

  it("parses Scenario B exact command", () => {
    const r = parseDemoCommand("Show overdue invoices above $5,000.");
    expect(r.intent).toBe("QUERY_INVOICES");
    expect(r.presentationKey).toBe("invoice_list");
    if (r.intent === "QUERY_INVOICES") {
      expect(r.arguments.minimumAmountCents).toBe(500000);
    }
  });

  it("parses Scenario B without dollar sign", () => {
    const r = parseDemoCommand("Show overdue invoices above 5,000");
    expect(r.intent).toBe("QUERY_INVOICES");
    if (r.intent === "QUERY_INVOICES") {
      expect(r.arguments.minimumAmountCents).toBe(500000);
    }
  });

  it("parses the deterministic broader overdue query", () => {
    const result = parseDemoCommand("Show overdue invoices");
    expect(result.intent).toBe("QUERY_INVOICES");
    if (result.intent === "QUERY_INVOICES") {
      expect(result.arguments).toEqual({ status: "Overdue" });
    }
  });

  it.each([
    "Show overdue invoices above bananas",
    "Show overdue invoices above -5000",
    "Show overdue invoices above 1e3",
    "Show overdue invoices above $5,000.001",
    "Show overdue invoices above $999999999999999",
  ])("rejects malformed thresholds instead of substituting a default: %s", (input) => {
    expect(() => parseDemoCommand(input)).toThrow(/valid positive dollar threshold/i);
  });

  it("parses Scenario C exact command", () => {
    const r = parseDemoCommand("Compare paid and overdue invoices this month.");
    expect(r.intent).toBe("COMPARE_INVOICES");
    expect(r.presentationKey).toBe("invoice_comparison");
  });

  it("parses Scenario C abbreviated", () => {
    const r = parseDemoCommand("compare paid and overdue");
    expect(r.intent).toBe("COMPARE_INVOICES");
  });

  it("returns UNKNOWN for unmatched command", () => {
    const r = parseDemoCommand("What is the meaning of life?");
    expect(r.intent).toBe("UNKNOWN");
  });

  it("returns UNKNOWN for empty input after normalization", () => {
    const r = parseDemoCommand("   ");
    expect(r.intent).toBe("UNKNOWN");
  });

  it("returns UNKNOWN for gibberish", () => {
    const r = parseDemoCommand("asdfghjkl");
    expect(r.intent).toBe("UNKNOWN");
  });

  it("normalizes mixed case for matching", () => {
    const r = parseDemoCommand("SHOW PENDING INVOICES");
    expect(r.intent).toBe("QUERY_INVOICES");
  });
});

describe("parseDemoCommand - Scenario D create invoice", () => {
  it("parses the canonical exact command", () => {
    const r = parseDemoCommand(
      "Create an invoice for Northstar Labs for $8,500 due August 15 for onboarding support.",
    );
    expect(r.intent).toBe("CREATE_INVOICE_FORM");
    expect(r.operation).toBe("prepare_invoice_create");
    expect(r.presentationKey).toBe("invoice_create_form");
    if (r.intent === "CREATE_INVOICE_FORM") {
      expect(r.arguments).toEqual({
        accountName: "Northstar Labs",
        amountCents: 850000,
        dueAt: "2026-08-15",
        description: "onboarding support",
      });
    }
  });

  it("parses without trailing punctuation", () => {
    const r = parseDemoCommand(
      "Create an invoice for Northstar Labs for $8,500 due August 15 for onboarding support",
    );
    if (r.intent === "CREATE_INVOICE_FORM") {
      expect(r.arguments.accountName).toBe("Northstar Labs");
      expect(r.arguments.amountCents).toBe(850000);
      expect(r.arguments.dueAt).toBe("2026-08-15");
    }
  });

  it("parses with leading capital case", () => {
    const r = parseDemoCommand(
      "Create an Invoice for NORTHSTAR LABS for $8,500 due AUGUST 15 for onboarding support",
    );
    if (r.intent === "CREATE_INVOICE_FORM") {
      expect(r.arguments.accountName).toBe("NORTHSTAR LABS");
      expect(r.arguments.dueAt).toBe("2026-08-15");
    }
  });

  it("parses with whitespace differences", () => {
    const r = parseDemoCommand(
      "  Create   an  invoice  for  Northstar  Labs  for  $8,500  due  August  15  for  onboarding  support.  ",
    );
    if (r.intent === "CREATE_INVOICE_FORM") {
      expect(r.arguments.accountName).toBe("Northstar  Labs");
      expect(r.arguments.amountCents).toBe(850000);
      expect(r.arguments.dueAt).toBe("2026-08-15");
      expect(r.arguments.description).toBe("onboarding  support");
    }
  });

  it("parses an explicit ISO due date", () => {
    const r = parseDemoCommand(
      "Create an invoice for Northstar Labs for $8,500 due 2026-08-15 for onboarding support.",
    );
    if (r.intent === "CREATE_INVOICE_FORM") {
      expect(r.arguments.dueAt).toBe("2026-08-15");
    }
  });

  it("parses September abbreviation", () => {
    const r = parseDemoCommand(
      "Create an invoice for Northstar Labs for $8,500 due Sept 1 for onboarding support.",
    );
    if (r.intent === "CREATE_INVOICE_FORM") {
      expect(r.arguments.dueAt).toBe("2026-09-01");
    }
  });

  describe("Scenario E — mark invoice as paid", () => {
    it("parses the exact command into UPDATE_INVOICE", () => {
      const r = parseDemoCommand("Mark invoice INV-2026-1047 as paid.");
      expect(r.intent).toBe("UPDATE_INVOICE");
      expect(r.operation).toBe("update_invoice");
      expect(r.presentationKey).toBe("invoice_action_receipt");
      if (r.intent === "UPDATE_INVOICE") {
        expect(r.arguments.invoiceNumber).toBe("INV-2026-1047");
        expect(r.arguments.changes).toEqual({ status: "Paid" });
      }
    });

    it("is case-insensitive on the status keyword", () => {
      const r = parseDemoCommand("Mark invoice INV-2026-1047 AS PAID.");
      expect(r.intent).toBe("UPDATE_INVOICE");
      if (r.intent === "UPDATE_INVOICE") {
        expect(r.arguments.changes).toEqual({ status: "Paid" });
      }
    });

    it("normalises the invoice number with a short numeric suffix", () => {
      const r = parseDemoCommand("Mark invoice INV-2026-47 as paid");
      if (r.intent === "UPDATE_INVOICE") {
        expect(r.arguments.invoiceNumber).toBe("INV-2026-0047");
      } else {
        throw new Error("Expected UPDATE_INVOICE intent");
      }
    });

    it("parses alternate status keywords", () => {
      const draft = parseDemoCommand("Mark invoice INV-2026-1047 as draft.");
      const pending = parseDemoCommand("Mark invoice INV-2026-1047 as pending.");
      const overdue = parseDemoCommand("Mark invoice INV-2026-1047 as overdue.");
      if (
        draft.intent !== "UPDATE_INVOICE" ||
        pending.intent !== "UPDATE_INVOICE" ||
        overdue.intent !== "UPDATE_INVOICE"
      ) {
        throw new Error("Expected UPDATE_INVOICE intent for all status variants");
      }
      expect(draft.arguments.changes).toEqual({ status: "Draft" });
      expect(pending.arguments.changes).toEqual({ status: "Pending" });
      expect(overdue.arguments.changes).toEqual({ status: "Overdue" });
    });

    it("rejects an unrecognised status keyword", () => {
      expect(() => parseDemoCommand("Mark invoice INV-2026-1047 as archived.")).toThrow(
        /supported status/i,
      );
    });

    it("rejects a malformed invoice number", () => {
      expect(() => parseDemoCommand("Mark invoice INV-2026 as paid.")).toThrow(
        /exact invoice number/i,
      );
    });
  });

  it("rejects a missing amount", () => {
    expect(() =>
      parseDemoCommand(
        "Create an invoice for Northstar Labs due August 15 for onboarding support.",
      ),
    ).toThrow(/amount/i);
  });

  it("rejects a missing account name", () => {
    expect(() =>
      parseDemoCommand(
        "Create an invoice for $8,500 due August 15 for onboarding support.",
      ),
    ).toThrow(/account/i);
  });

  it("rejects a missing due date", () => {
    expect(() =>
      parseDemoCommand(
        "Create an invoice for Northstar Labs for $8,500 for onboarding support.",
      ),
    ).toThrow(/due date/i);
  });

  it("rejects a missing description", () => {
    expect(() =>
      parseDemoCommand("Create an invoice for Northstar Labs for $8,500 due August 15."),
    ).toThrow(/describe the work/i);
  });

  it("rejects an unrecognised due date token", () => {
    expect(() =>
      parseDemoCommand(
        "Create an invoice for Northstar Labs for $8,500 due sometime soon for onboarding support.",
      ),
    ).toThrow(/recognizable due date/i);
  });

  it("rejects an impossible calendar due date", () => {
    expect(() =>
      parseDemoCommand(
        "Create an invoice for Northstar Labs for $8,500 due Feb 30 for onboarding support.",
      ),
    ).toThrow(/valid calendar date/i);
  });
});
