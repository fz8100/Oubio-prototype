import { describe, expect, it } from "vitest";
import { plannerResultSchema } from "@/lib/planner/schema";
import { parseDemoCommand } from "@/lib/demo-parser";
import { PlannerInputError } from "@/lib/demo-parser";

function isInspectPlan<T extends { intent: string }>(
  result: T,
): result is Extract<T, { intent: "INSPECT" }> {
  return result.intent === "INSPECT";
}

describe("INSPECT schema", () => {
  it("validates a valid INSPECT invoice detail plan", () => {
    const plan = {
      intent: "INSPECT",
      operation: "inspect_entity",
      arguments: {
        entityType: "invoice",
        entityRef: "INV-2026-1047",
        presentation: "detail",
      },
      presentationKey: "invoice_detail",
      humanReadable: "Show invoice INV-2026-1047",
    };
    const result = plannerResultSchema.safeParse(plan);
    expect(result.success).toBe(true);
    if (result.success && isInspectPlan(result.data)) {
      expect(result.data.intent).toBe("INSPECT");
      expect(result.data.arguments.entityType).toBe("invoice");
    }
  });

  it("validates a valid INSPECT account summary plan", () => {
    const plan = {
      intent: "INSPECT",
      operation: "inspect_entity",
      arguments: {
        entityType: "account",
        entityRef: "Northstar Labs",
        presentation: "summary",
      },
      presentationKey: "account_summary",
      humanReadable: "Summarize Northstar Labs",
    };
    const result = plannerResultSchema.safeParse(plan);
    expect(result.success).toBe(true);
  });

  it("validates INSPECT with related presentation", () => {
    const plan = {
      intent: "INSPECT",
      operation: "inspect_entity",
      arguments: {
        entityType: "invoice",
        entityRef: "INV-2026-1052",
        presentation: "related",
      },
      presentationKey: "invoice_detail",
      humanReadable: "Show related for INV-2026-1052",
    };
    const result = plannerResultSchema.safeParse(plan);
    expect(result.success).toBe(true);
  });

  it("rejects INSPECT with invalid entityType", () => {
    const plan = {
      intent: "INSPECT",
      operation: "inspect_entity",
      arguments: {
        entityType: "user",
        entityRef: "test",
        presentation: "detail",
      },
      presentationKey: "invoice_detail",
      humanReadable: "Test",
    };
    const result = plannerResultSchema.safeParse(plan);
    expect(result.success).toBe(false);
  });

  it("rejects INSPECT with invalid presentation", () => {
    const plan = {
      intent: "INSPECT",
      operation: "inspect_entity",
      arguments: {
        entityType: "invoice",
        entityRef: "INV-2026-1047",
        presentation: "analysis",
      },
      presentationKey: "invoice_detail",
      humanReadable: "Test",
    };
    const result = plannerResultSchema.safeParse(plan);
    expect(result.success).toBe(false);
  });

  it("rejects INSPECT with empty entityRef", () => {
    const plan = {
      intent: "INSPECT",
      operation: "inspect_entity",
      arguments: {
        entityType: "invoice",
        entityRef: "",
        presentation: "detail",
      },
      presentationKey: "invoice_detail",
      humanReadable: "Test",
    };
    const result = plannerResultSchema.safeParse(plan);
    expect(result.success).toBe(false);
  });

  it("accepts account_summary presentationKey with invoice entityType", () => {
    // presentationKey is not strictly validated against entityType;
    // the route handler uses entityType to choose the right composer
    const plan = {
      intent: "INSPECT",
      operation: "inspect_entity",
      arguments: {
        entityType: "invoice",
        entityRef: "INV-2026-1047",
        presentation: "detail",
      },
      presentationKey: "account_summary",
      humanReadable: "Test",
    };
    const result = plannerResultSchema.safeParse(plan);
    expect(result.success).toBe(true);
  });

  it("rejects INSPECT with missing arguments", () => {
    const plan = {
      intent: "INSPECT",
      operation: "inspect_entity",
      arguments: { entityType: "invoice" },
      presentationKey: "invoice_detail",
      humanReadable: "Test",
    };
    const result = plannerResultSchema.safeParse(plan);
    expect(result.success).toBe(false);
  });
});

describe("INSPECT demo parser", () => {
  it("parses 'Show me invoice INV-2026-1047' as INSPECT detail", () => {
    const result = parseDemoCommand("Show me invoice INV-2026-1047");
    expect(result.intent).toBe("INSPECT");
    if (isInspectPlan(result)) {
      expect(result.arguments.entityType).toBe("invoice");
      expect(result.arguments.entityRef).toBe("INV-2026-1047");
      expect(result.arguments.presentation).toBe("detail");
    }
  });

  it("parses 'Explain invoice INV-2026-1052' as INSPECT summary", () => {
    const result = parseDemoCommand("Explain invoice INV-2026-1052");
    expect(result.intent).toBe("INSPECT");
    if (isInspectPlan(result)) {
      expect(result.arguments.entityType).toBe("invoice");
      expect(result.arguments.entityRef).toBe("INV-2026-1052");
      expect(result.arguments.presentation).toBe("summary");
    }
  });

  it("parses 'What is INV-2026-1047?' as INSPECT detail", () => {
    const result = parseDemoCommand("What is INV-2026-1047?");
    expect(result.intent).toBe("INSPECT");
    if (isInspectPlan(result)) {
      expect(result.arguments.entityRef).toBe("INV-2026-1047");
    }
  });

  it("parses 'Tell me about invoice INV-2026-1050' as INSPECT detail", () => {
    const result = parseDemoCommand("Tell me about invoice INV-2026-1050");
    expect(result.intent).toBe("INSPECT");
    if (isInspectPlan(result)) {
      expect(result.arguments.entityType).toBe("invoice");
    }
  });

  it("parses 'Show invoice INV-2026-1047' as INSPECT", () => {
    const result = parseDemoCommand("Show invoice INV-2026-1047");
    expect(result.intent).toBe("INSPECT");
  });

  it("parses 'Display INV-2026-1047' as INSPECT", () => {
    const result = parseDemoCommand("Display INV-2026-1047");
    expect(result.intent).toBe("INSPECT");
    if (isInspectPlan(result)) {
      expect(result.arguments.entityRef).toBe("INV-2026-1047");
    }
  });

  it("parses 'View invoice INV-2026-1052 details' as INSPECT", () => {
    const result = parseDemoCommand("View invoice INV-2026-1052 details");
    expect(result.intent).toBe("INSPECT");
  });

  it("parses 'Look at INV-2026-1048' as INSPECT", () => {
    const result = parseDemoCommand("Look at INV-2026-1048");
    expect(result.intent).toBe("INSPECT");
    if (isInspectPlan(result)) {
      expect(result.arguments.entityRef).toBe("INV-2026-1048");
    }
  });

  it("parses 'Get INV-2026-1051 for me' as INSPECT", () => {
    const result = parseDemoCommand("Get INV-2026-1051 for me");
    expect(result.intent).toBe("INSPECT");
  });

  it("parses 'Summarize invoice INV-2026-1052' as INSPECT summary", () => {
    const result = parseDemoCommand("Summarize invoice INV-2026-1052");
    expect(result.intent).toBe("INSPECT");
    if (isInspectPlan(result)) {
      expect(result.arguments.presentation).toBe("summary");
    }
  });

  it("parses 'Show me account Acme Robotics' as INSPECT account", () => {
    const result = parseDemoCommand("Show me account Acme Robotics");
    expect(result.intent).toBe("INSPECT");
    if (isInspectPlan(result)) {
      expect(result.arguments.entityType).toBe("account");
      expect(result.arguments.entityRef).toBe("acme robotics");
    }
  });

  it("parses 'Summarize account Northstar Labs' as INSPECT account", () => {
    const result = parseDemoCommand("Summarize account Northstar Labs");
    expect(result.intent).toBe("INSPECT");
    if (isInspectPlan(result)) {
      expect(result.arguments.entityType).toBe("account");
      expect(result.arguments.entityRef).toBe("northstar labs");
    }
  });

  it("parses 'Explain account for Acme Robotics' as INSPECT", () => {
    const result = parseDemoCommand("Explain account for Acme Robotics");
    expect(result.intent).toBe("INSPECT");
    if (isInspectPlan(result)) {
      expect(result.arguments.entityType).toBe("account");
    }
  });

  it("parses 'Tell me about Summit Freight account' as INSPECT", () => {
    const result = parseDemoCommand("Tell me about Summit Freight account");
    expect(result.intent).toBe("INSPECT");
    if (isInspectPlan(result)) {
      expect(result.arguments.entityType).toBe("account");
    }
  });

  it("parses 'Explain me the invoice for Summit Freight account' as INSPECT account (regression for 'Record not found')", () => {
    const result = parseDemoCommand("Explain me the invoice for Summit Freight account");
    expect(result.intent).toBe("INSPECT");
    if (isInspectPlan(result)) {
      expect(result.arguments.entityType).toBe("account");
      expect(result.arguments.entityRef).toBe("summit freight");
    }
  });

  it("parses 'Show me the invoices for Acme Robotics' as INSPECT account", () => {
    const result = parseDemoCommand("Show me the invoices for Acme Robotics");
    expect(result.intent).toBe("INSPECT");
    if (isInspectPlan(result)) {
      expect(result.arguments.entityType).toBe("account");
      expect(result.arguments.entityRef).toBe("acme robotics");
    }
  });

  it("parses 'Tell me the invoice for Nova Retail' (no trailing 'account') as INSPECT account", () => {
    const result = parseDemoCommand("Tell me the invoice for Nova Retail");
    expect(result.intent).toBe("INSPECT");
    if (isInspectPlan(result)) {
      expect(result.arguments.entityType).toBe("account");
      expect(result.arguments.entityRef).toBe("nova retail");
    }
  });

  it("parses 'Tell me about the Summit Freight account' with leading 'the' as INSPECT account", () => {
    const result = parseDemoCommand("Tell me about the Summit Freight account");
    expect(result.intent).toBe("INSPECT");
    if (isInspectPlan(result)) {
      expect(result.arguments.entityType).toBe("account");
      expect(result.arguments.entityRef).toBe("summit freight");
    }
  });

  it("does NOT match 'Tell me about the CRM features' as INSPECT", () => {
    const result = parseDemoCommand("Tell me about the CRM features");
    // Should fall through to UNKNOWN, not match INSPECT account
    expect(result.intent).toBe("UNKNOWN");
  });

  it("does NOT match 'delete invoice INV-2026-1052' as INSPECT", () => {
    const result = parseDemoCommand("Delete invoice INV-2026-1052");
    // Delete should match before INSPECT due to ordering
    expect(result.intent).toBe("DELETE_INVOICE");
  });

  it("does NOT match 'mark invoice INV-2026-1047 as paid' as INSPECT", () => {
    const result = parseDemoCommand("Mark invoice INV-2026-1047 as paid");
    // Update should match because "mark" is not in INSPECT keywords
    expect(result.intent).toBe("UPDATE_INVOICE");
  });

  it("throws PlannerInputError for invalid amount in overdue above", () => {
    expect(() => parseDemoCommand("Show overdue invoices above invalid")).toThrow(
      PlannerInputError,
    );
  });
});
