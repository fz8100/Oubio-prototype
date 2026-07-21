import { describe, expect, it } from "vitest";
import { buildSessionState } from "@/lib/session/seed";
import { SessionDataSource } from "@/lib/data-source/session-source";
import { createInvoiceWithLog } from "@/lib/services/invoice-create";
import { undoInvoiceCreate } from "@/lib/services/invoice-undo-create";

describe("invoice services against the session source", () => {
  it("createInvoiceWithLog inserts an invoice and a log", async () => {
    const ds = new SessionDataSource(buildSessionState());
    const beforeCount = (await ds.invoices.listAll()).length;
    const account = await ds.accounts.findByName("Acme Robotics");
    const result = await createInvoiceWithLog(ds, {
      accountId: account!.id,
      amountCents: 9999_00,
      status: "Pending",
      issuedAt: "2026-07-15",
      dueAt: "2026-08-15",
      description: "Test invoice",
      command: "Test command",
    });
    expect((await ds.invoices.listAll()).length).toBe(beforeCount + 1);
    const logs = await ds.actionLogs.listByTarget(result.invoice.id);
    expect(logs.length).toBe(1);
  });

  it("undoInvoiceCreate removes the invoice and marks the log REVERTED", async () => {
    const ds = new SessionDataSource(buildSessionState());
    const account = await ds.accounts.findByName("Acme Robotics");
    const created = await createInvoiceWithLog(ds, {
      accountId: account!.id,
      amountCents: 9999_00,
      status: "Pending",
      issuedAt: "2026-07-15",
      dueAt: "2026-08-15",
      description: "Test invoice",
      command: "Test command",
    });
    await undoInvoiceCreate(ds, { actionLogId: created.actionLogId });
    expect(await ds.invoices.findByNumber(created.invoice.invoiceNumber)).toBeNull();
    const logs = await ds.actionLogs.listByTarget(created.invoice.id);
    expect(logs[0]?.status).toBe("REVERTED");
  });
});
