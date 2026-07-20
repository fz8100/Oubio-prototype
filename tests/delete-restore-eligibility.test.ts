import { describe, expect, it } from "vitest";
import {
  evaluateDeleteRestoreEligibility,
  isDeleteRestoreEligible,
} from "@/lib/services/delete-restore";

const baseActionLog = {
  id: "log-1",
  actionType: "DELETE_INVOICE" as const,
  entityType: "Invoice" as const,
  targetId: "invoice-1",
  status: "EXECUTED" as const,
  undoAvailable: true as const,
  versionAtExecution: 2 as const,
};

const baseInput = {
  actionLog: baseActionLog,
  existingInvoiceById: null as { id: string } | null,
  existingInvoiceByNumber: null as { id: string } | null,
  accountExists: true as boolean,
};

describe("evaluateDeleteRestoreEligibility", () => {
  it("returns ELIGIBLE when all conditions are met", () => {
    const result = evaluateDeleteRestoreEligibility(baseInput);
    expect(result).toBe("ELIGIBLE");
    expect(isDeleteRestoreEligible(result)).toBe(true);
  });

  it("returns RECORD_EXISTS when an invoice with the same ID already exists", () => {
    const result = evaluateDeleteRestoreEligibility({
      ...baseInput,
      existingInvoiceById: { id: "invoice-1" },
    });
    expect(result).toBe("RECORD_EXISTS");
    expect(isDeleteRestoreEligible(result)).toBe(false);
  });

  it("returns INVOICE_NUMBER_EXISTS when an invoice with the same number exists", () => {
    const result = evaluateDeleteRestoreEligibility({
      ...baseInput,
      existingInvoiceByNumber: { id: "other-id" },
    });
    expect(result).toBe("INVOICE_NUMBER_EXISTS");
    expect(isDeleteRestoreEligible(result)).toBe(false);
  });

  it("returns ACCOUNT_MISSING when the required account no longer exists", () => {
    const result = evaluateDeleteRestoreEligibility({
      ...baseInput,
      accountExists: false,
    });
    expect(result).toBe("ACCOUNT_MISSING");
    expect(isDeleteRestoreEligible(result)).toBe(false);
  });

  it("returns ALREADY_REVERTED when the action log is REVERTED", () => {
    const result = evaluateDeleteRestoreEligibility({
      ...baseInput,
      actionLog: { ...baseActionLog, status: "REVERTED" },
    });
    expect(result).toBe("ALREADY_REVERTED");
  });

  it("returns NOT_ELIGIBLE when action log is REVERT_BLOCKED", () => {
    const result = evaluateDeleteRestoreEligibility({
      ...baseInput,
      actionLog: { ...baseActionLog, status: "REVERT_BLOCKED" },
    });
    expect(result).toBe("NOT_ELIGIBLE");
  });

  it("returns NOT_ELIGIBLE when undoAvailable is false", () => {
    const result = evaluateDeleteRestoreEligibility({
      ...baseInput,
      actionLog: { ...baseActionLog, undoAvailable: false },
    });
    expect(result).toBe("NOT_ELIGIBLE");
  });

  it("returns NOT_ELIGIBLE when versionAtExecution is null", () => {
    const result = evaluateDeleteRestoreEligibility({
      ...baseInput,
      actionLog: { ...baseActionLog, versionAtExecution: null },
    });
    expect(result).toBe("NOT_ELIGIBLE");
  });

  it("returns NOT_ELIGIBLE for non-DELETE action type", () => {
    const result = evaluateDeleteRestoreEligibility({
      ...baseInput,
      actionLog: { ...baseActionLog, actionType: "UPDATE_INVOICE" },
    });
    expect(result).toBe("NOT_ELIGIBLE");
  });

  it("returns NOT_ELIGIBLE for non-Invoice entity type", () => {
    const result = evaluateDeleteRestoreEligibility({
      ...baseInput,
      actionLog: { ...baseActionLog, entityType: "Account" },
    });
    expect(result).toBe("NOT_ELIGIBLE");
  });
});
