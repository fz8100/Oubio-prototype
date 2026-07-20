import { describe, expect, it } from "vitest";
import {
  buildCounts,
  describeFilterLabel,
  formatRelative,
  shortenId,
  toDisplayItem,
  type HistoryFilter,
} from "@/lib/history/format";
import type { ActionLogListEntry } from "@/lib/queries/history";

const baseEntry: ActionLogListEntry = {
  id: "log_abc1234567890",
  actionType: "UPDATE_INVOICE",
  entityType: "Invoice",
  targetId: "inv-1",
  entityLabel: "INV-2026-1047",
  command: "Mark invoice INV-2026-1047 as paid.",
  status: "EXECUTED",
  undoAvailable: true,
  versionAtExecution: 2,
  createdAt: new Date(Date.now() - 60_000).toISOString(),
  before: {
    invoiceNumber: "INV-2026-1047",
    status: "Pending",
    amountCents: 1080000,
    description: "July platform subscription",
    issuedAt: "2026-07-01",
    dueAt: "2026-07-22",
    version: 1,
  },
  after: {
    invoiceNumber: "INV-2026-1047",
    status: "Paid",
    amountCents: 1080000,
    description: "July platform subscription",
    issuedAt: "2026-07-01",
    dueAt: "2026-07-22",
    version: 2,
  },
  isUpdate: true,
  isCreate: false,
  isDelete: false,
};

describe("history format helpers", () => {
  it("shortens action ids", () => {
    expect(shortenId("log_abc1234567890")).toMatch(/^log_ab…7890$/);
    expect(shortenId("short")).toBe("short");
  });

  it("formats relative times", () => {
    expect(formatRelative(0)).toMatch(/just now/i);
    expect(formatRelative(30_000)).toMatch(/just now/i);
    expect(formatRelative(5 * 60_000)).toMatch(/5 minutes ago/i);
    expect(formatRelative(2 * 60 * 60_000)).toMatch(/2 hours ago/i);
    expect(formatRelative(3 * 24 * 60 * 60_000)).toMatch(/3 days ago/i);
  });

  it("builds a status to filter mapping for tabs", () => {
    expect(buildCounts([])).toEqual({ all: 0, executed: 0, undone: 0, review: 0 });
    expect(
      buildCounts([
        baseEntry,
        { ...baseEntry, id: "log2", status: "REVERTED", undoAvailable: false },
        { ...baseEntry, id: "log3", status: "REVERT_BLOCKED" },
      ]),
    ).toEqual({ all: 3, executed: 1, undone: 1, review: 1 });
  });

  it("describes filter labels", () => {
    expect(describeFilterLabel("all")).toMatch(/All/i);
    expect(describeFilterLabel("executed")).toMatch(/Executed/i);
    expect(describeFilterLabel("reverted")).toMatch(/Reverted/i);
    expect(describeFilterLabel("review")).toMatch(/Review/i);
  });

  it("converts a list entry to a display item with status, diff, and detail", () => {
    const item = toDisplayItem(baseEntry);
    expect(item.title).toMatch(/INV-2026-1047/);
    expect(item.title).toMatch(/Paid/);
    expect(item.diffSummary).toMatch(/Pending/);
    expect(item.diffSummary).toMatch(/Paid/);
    expect(item.statusLabel).toBeDefined();
    expect(item.statusVariant).toBe("positive");
    expect(item.detail.affectedFields.length).toBeGreaterThan(0);
    expect(item.shortId).toMatch(/…/);
    expect(item.tabFilter).toBe<HistoryFilter>("executed");
  });

  it("marks blocked actions as review-required", () => {
    const item = toDisplayItem({ ...baseEntry, status: "REVERT_BLOCKED" });
    expect(item.statusVariant).toBe("warning");
    expect(item.tabFilter).toBe<HistoryFilter>("review");
    expect(item.undoDisabledReason).toMatch(/review/i);
  });

  it("does not expose raw JSON in the display item", () => {
    const item = toDisplayItem(baseEntry);
    const serialized = JSON.stringify(item);
    expect(serialized).not.toContain("beforeState");
    expect(serialized).not.toContain("afterState");
    expect(serialized).not.toContain("schemaVersion");
  });
});
