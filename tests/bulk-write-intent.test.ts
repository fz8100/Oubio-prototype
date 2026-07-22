import { describe, expect, it } from "vitest";
import { detectBulkWriteIntent } from "@/lib/services/bulk-write-intent";

describe("detectBulkWriteIntent", () => {
  it("mark all pending invoices as paid → true", () => {
    expect(detectBulkWriteIntent("mark all pending invoices as paid")).toBe(true);
  });
  it("delete all overdue invoices → true", () => {
    expect(detectBulkWriteIntent("delete all overdue invoices")).toBe(true);
  });
  it("update every overdue invoice → true", () => {
    expect(detectBulkWriteIntent("update every overdue invoice")).toBe(true);
  });
  it("change all overdue to paid → true", () => {
    expect(detectBulkWriteIntent("change all overdue to paid")).toBe(true);
  });
  it("bulk update all invoices → true", () => {
    expect(detectBulkWriteIntent("bulk update all invoices")).toBe(true);
  });
  it("update all the details for INV-2026-1043 → false (specific invoice)", () => {
    expect(detectBulkWriteIntent("update all the details for INV-2026-1043")).toBe(false);
  });
  it("mark INV-2026-1043 and INV-2026-1048 as paid → false (enumerated)", () => {
    expect(detectBulkWriteIntent("mark INV-2026-1043 and INV-2026-1048 as paid")).toBe(false);
  });
  it("show all invoices → false (read, no write verb)", () => {
    expect(detectBulkWriteIntent("show all invoices")).toBe(false);
  });
  it("mark INV-2026-1042 as paid → false (single invoice)", () => {
    expect(detectBulkWriteIntent("mark INV-2026-1042 as paid")).toBe(false);
  });
});
