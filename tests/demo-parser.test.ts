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
