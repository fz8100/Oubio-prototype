import { describe, expect, it } from "vitest";
import { detectHelpIntent } from "@/lib/services/help-intent";

describe("detectHelpIntent", () => {
  it("returns true for standalone 'hello'", () => {
    expect(detectHelpIntent("hello")).toBe(true);
  });
  it("returns true for 'hi there'", () => {
    expect(detectHelpIntent("hi there")).toBe(true);
  });
  it("returns true for 'help'", () => {
    expect(detectHelpIntent("help")).toBe(true);
  });
  it("returns true for 'what can you do'", () => {
    expect(detectHelpIntent("what can you do")).toBe(true);
  });
  it("returns true for 'get started'", () => {
    expect(detectHelpIntent("get started")).toBe(true);
  });
  it("returns false for 'help me find overdue invoices'", () => {
    expect(detectHelpIntent("help me find overdue invoices")).toBe(false);
  });
  it("returns false for 'hey show me pending invoices'", () => {
    expect(detectHelpIntent("hey show me pending invoices")).toBe(false);
  });
  it("returns false for 'hi, what invoices are overdue'", () => {
    expect(detectHelpIntent("hi, what invoices are overdue")).toBe(false);
  });
  it("returns false for 'show overdue invoices'", () => {
    expect(detectHelpIntent("show overdue invoices")).toBe(false);
  });
  it("returns false for 'invoices for Acme'", () => {
    expect(detectHelpIntent("invoices for Acme")).toBe(false);
  });
});
