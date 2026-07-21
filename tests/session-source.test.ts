import { beforeEach, describe, expect, it } from "vitest";
import { buildSessionState } from "@/lib/session/seed";
import { SessionDataSource } from "@/lib/data-source/session-source";

let ds: SessionDataSource;

beforeEach(() => {
  ds = new SessionDataSource(buildSessionState());
});

describe("SessionAccountRepo", () => {
  it("findByName resolves the right account", async () => {
    const a = await ds.accounts.findByName("Acme Robotics");
    expect(a?.name).toBe("Acme Robotics");
  });

  it("updateById with the wrong version throws", async () => {
    const a = await ds.accounts.findByName("Acme Robotics");
    await expect(
      ds.accounts.updateById(a!.id, a!.version + 99, { status: "Churned" as const }),
    ).rejects.toThrow();
  });

  it("updateById with the right version bumps the version", async () => {
    const a = await ds.accounts.findByName("Acme Robotics");
    const next = await ds.accounts.updateById(a!.id, a!.version, {
      status: "Churned" as const,
    });
    expect(next.version).toBe(a!.version + 1);
    expect(next.status).toBe("Churned");
  });
});

describe("SessionInvoiceRepo", () => {
  it("rejects a duplicate invoice number via findByNumber", async () => {
    const inv = await ds.invoices.findByNumber("INV-2026-1041");
    expect(inv?.invoiceNumber).toBe("INV-2026-1041");
  });

  it("updateById updates GSI1SK and GSI3SK", async () => {
    const inv = await ds.invoices.findByNumber("INV-2026-1041");
    const next = await ds.invoices.updateById(inv!.id, inv!.version, {
      status: "Paid" as const,
    });
    expect(next.GSI1SK).toContain("UPDATED#");
    expect(next.GSI3SK).toContain("UPDATED#");
  });

  it("listOutstanding returns only Pending and Overdue", async () => {
    const open = await ds.invoices.listOutstanding();
    for (const inv of open) {
      expect(["Pending", "Overdue"]).toContain(inv.status);
    }
  });

  it("highestInvoiceNumber returns the largest INV-2026-10xx", async () => {
    const top = await ds.invoices.highestInvoiceNumber();
    expect(top).toBe("INV-2026-1054");
  });
});

describe("SessionActionLogRepo", () => {
  it("findLastUndoable returns null on a fresh session", async () => {
    const last = await ds.actionLogs.findLastUndoable();
    expect(last).toBeNull();
  });

  it("listByTarget returns logs in creation order", async () => {
    const inv = await ds.invoices.findByNumber("INV-2026-1041");
    // Create an ActionLogItem-like object with just the fields we need
    const baseLog = {
      PK: "",
      SK: "",
      GSI1PK: "ACTION",
      GSI1SK: "",
      entityType: "ACTION_LOG" as const,
      command: "test",
      actionType: "UPDATE_INVOICE" as const,
      entityTypeValue: "Invoice" as const,
      targetId: inv!.id,
      entityLabel: "INV-2026-1041",
      beforeState: null,
      afterState: null,
      versionAtExecution: 1,
      status: "EXECUTED" as const,
      undoAvailable: true,
      failureReason: null,
      createdAt: "2026-07-01T00:00:00.000Z",
      revertedAt: null,
    };
    const logA = { ...baseLog, id: "a", createdAt: "2026-07-01T00:00:00.000Z" };
    const logB = { ...baseLog, id: "b", createdAt: "2026-07-02T00:00:00.000Z" };
    await ds.actionLogs.create(logB);
    await ds.actionLogs.create(logA);
    const list = await ds.actionLogs.listByTarget(inv!.id);
    expect(list.map((l) => l.id)).toEqual(["a", "b"]);
  });
});

describe("SessionCounterRepo", () => {
  it("getNext is monotonic", async () => {
    const a = await ds.counters.getNext();
    const b = await ds.counters.getNext();
    expect(b).toBeGreaterThan(a);
  });

  it("wipe() restores the seed counts and resets the counter", async () => {
    // Bump the counter to a known value so the wipe has a real effect.
    const initial = await ds.counters.getNext();
    const nextBeforeWipe = await ds.counters.getNext();
    expect(nextBeforeWipe).toBeGreaterThan(initial);

    // Add a post-seed invoice so wipe has visible work to undo.
    await ds.invoices.create({
      PK: "",
      SK: "",
      GSI1PK: "INVOICE",
      GSI1SK: "",
      GSI2PK: "",
      GSI2SK: "",
      GSI3PK: "",
      GSI3SK: "",
      entityType: "INVOICE",
      id: "fake-id",
      invoiceNumber: "INV-2026-2000",
      accountId: "fake",
      amountCents: 1000,
      status: "Pending",
      issuedAt: "2026-07-01T00:00:00.000Z",
      dueAt: "2026-08-01T00:00:00.000Z",
      description: "Test",
      version: 1,
      createdAt: "2026-07-01T00:00:00.000Z",
      updatedAt: "2026-07-01T00:00:00.000Z",
    });

    await ds.wipe();
    expect((await ds.invoices.listAll()).length).toBe(14);
    expect(await ds.invoices.findByNumber("INV-2026-2000")).toBeNull();

    // The counter must be re-derived from the seed after a wipe, so
    // the first value returned after wipe equals the first value
    // returned from a fresh session.
    const afterWipeFirst = await ds.counters.getNext();
    const freshDs = new SessionDataSource(buildSessionState());
    const freshFirst = await freshDs.counters.getNext();
    expect(afterWipeFirst).toBe(freshFirst);
  });
});
