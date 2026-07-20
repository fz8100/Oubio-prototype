import { describe, expect, it } from "vitest";
import {
  evaluateCreateUndoEligibility,
  isCreateUndoEligible,
} from "@/lib/services/create-undo-eligibility";

const baseActionLog = {
  id: "log-1",
  actionType: "CREATE_INVOICE" as const,
  entityType: "Invoice" as const,
  targetId: "invoice-1",
  status: "EXECUTED" as const,
  undoAvailable: true as const,
  versionAtExecution: 1 as const,
};

describe("evaluateCreateUndoEligibility", () => {
  it("returns ELIGIBLE when the current invoice still has the same version", () => {
    const result = evaluateCreateUndoEligibility({
      actionLog: baseActionLog,
      currentInvoice: { id: "invoice-1", version: 1 },
    });
    expect(result).toBe("ELIGIBLE");
    expect(isCreateUndoEligible(result)).toBe(true);
  });

  it("returns EDITED_SINCE_CREATE when the current version is greater than versionAtExecution", () => {
    const result = evaluateCreateUndoEligibility({
      actionLog: baseActionLog,
      currentInvoice: { id: "invoice-1", version: 2 },
    });
    expect(result).toBe("EDITED_SINCE_CREATE");
    expect(isCreateUndoEligible(result)).toBe(false);
  });

  it("returns INVOICE_MISSING when the current invoice is null", () => {
    const result = evaluateCreateUndoEligibility({
      actionLog: baseActionLog,
      currentInvoice: null,
    });
    expect(result).toBe("INVOICE_MISSING");
    expect(isCreateUndoEligible(result)).toBe(false);
  });

  it("returns INVOICE_MISSING when the current invoice id no longer matches the action target", () => {
    const result = evaluateCreateUndoEligibility({
      actionLog: baseActionLog,
      currentInvoice: { id: "different-id", version: 1 },
    });
    expect(result).toBe("INVOICE_MISSING");
    expect(isCreateUndoEligible(result)).toBe(false);
  });

  it("returns ALREADY_REVERTED when the action log is REVERTED", () => {
    const result = evaluateCreateUndoEligibility({
      actionLog: { ...baseActionLog, status: "REVERTED" },
      currentInvoice: { id: "invoice-1", version: 1 },
    });
    expect(result).toBe("ALREADY_REVERTED");
    expect(isCreateUndoEligible(result)).toBe(false);
  });

  it("returns NOT_UNDOABLE when the action log is REVERT_BLOCKED", () => {
    const result = evaluateCreateUndoEligibility({
      actionLog: { ...baseActionLog, status: "REVERT_BLOCKED" },
      currentInvoice: { id: "invoice-1", version: 1 },
    });
    expect(result).toBe("NOT_UNDOABLE");
    expect(isCreateUndoEligible(result)).toBe(false);
  });

  it("returns NOT_UNDOABLE when the action log is not EXECUTED", () => {
    const result = evaluateCreateUndoEligibility({
      actionLog: { ...baseActionLog, status: "FAILED" },
      currentInvoice: { id: "invoice-1", version: 1 },
    });
    expect(result).toBe("NOT_UNDOABLE");
    expect(isCreateUndoEligible(result)).toBe(false);
  });

  it("returns NOT_UNDOABLE when undoAvailable is false", () => {
    const result = evaluateCreateUndoEligibility({
      actionLog: { ...baseActionLog, undoAvailable: false },
      currentInvoice: { id: "invoice-1", version: 1 },
    });
    expect(result).toBe("NOT_UNDOABLE");
    expect(isCreateUndoEligible(result)).toBe(false);
  });

  it("returns NOT_UNDOABLE when versionAtExecution is null", () => {
    const result = evaluateCreateUndoEligibility({
      actionLog: { ...baseActionLog, versionAtExecution: null },
      currentInvoice: { id: "invoice-1", version: 1 },
    });
    expect(result).toBe("NOT_UNDOABLE");
    expect(isCreateUndoEligible(result)).toBe(false);
  });

  it("returns NOT_UNDOABLE for a different action type", () => {
    const result = evaluateCreateUndoEligibility({
      actionLog: { ...baseActionLog, actionType: "UPDATE_INVOICE" },
      currentInvoice: { id: "invoice-1", version: 1 },
    });
    expect(result).toBe("NOT_UNDOABLE");
  });

  it("returns NOT_UNDOABLE for a different entity type", () => {
    const result = evaluateCreateUndoEligibility({
      actionLog: { ...baseActionLog, entityType: "Account" },
      currentInvoice: { id: "invoice-1", version: 1 },
    });
    expect(result).toBe("NOT_UNDOABLE");
  });
});
