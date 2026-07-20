import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { seedDatabase } from "@/lib/services/seed-service";
import { invoiceFilterSchema, listInvoices } from "@/lib/queries/invoices";
import { listAccounts } from "@/lib/queries/accounts";
import { getNextInvoiceNumber } from "@/lib/services/invoice-numbering";

const prisma = new PrismaClient();

beforeAll(async () => seedDatabase(prisma));
afterAll(async () => prisma.$disconnect());

describe("invoice filter validation", () => {
  it.each(["not-a-date", "2026-07-01T00:00:00.000Z", "2026-02-30"])(
    "rejects invalid date-only input: %s",
    (dateFrom) => {
      expect(invoiceFilterSchema.safeParse({ dateFrom }).success).toBe(false);
    },
  );

  it("accepts a valid date-only input", () => {
    expect(invoiceFilterSchema.safeParse({ dateFrom: "2026-07-01" }).success).toBe(true);
  });
});

describe("invoice query boundaries", () => {
  it("uses a half-open dateTo boundary", async () => {
    const rows = await listInvoices({
      dateFrom: "2026-07-01",
      dateTo: "2026-07-01",
    });
    expect(rows).toHaveLength(7);
    for (const row of rows) {
      expect(row.issuedAt.toISOString().slice(0, 10)).toBe("2026-07-01");
    }
  });

  it("uses strict greater-than amount filtering", async () => {
    const rows = await listInvoices({ status: "Overdue", minimumAmountCents: 500000 });
    expect(rows).toHaveLength(2);
    expect(rows.reduce((sum, row) => sum + row.amountCents, 0)).toBe(2145000);
    expect(rows.some((row) => row.invoiceNumber === "INV-2026-1049")).toBe(false);
  });
});

describe("account aggregates and numbering", () => {
  it("returns exact open invoice aggregates", async () => {
    const rows = await listAccounts({ search: "Acme" });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.openInvoiceCount).toBe(1);
    expect(rows[0]?.openInvoiceAmountCents).toBe(450000);
  });

  it("returns INV-2026-1055 after reset", async () => {
    await expect(getNextInvoiceNumber(prisma)).resolves.toBe("INV-2026-1055");
  });
});

describe("transactional reset", () => {
  it("produces complete identical business snapshots", async () => {
    await seedDatabase(prisma);
    const first = await businessSnapshot();
    await seedDatabase(prisma);
    expect(await businessSnapshot()).toEqual(first);
  });

  it("rolls back a controlled mid-seed failure", async () => {
    await seedDatabase(prisma);
    const before = await businessSnapshot();

    await expect(
      seedDatabase(prisma, {
        afterAccountsCreated: () => {
          throw new Error("Controlled seed failure");
        },
      }),
    ).rejects.toThrow("Controlled seed failure");

    expect(await businessSnapshot()).toEqual(before);
  });
});

describe("relation restriction", () => {
  it("returns the precise constraint error and preserves state", async () => {
    const acme = await prisma.account.findFirst({ where: { name: "Acme Robotics" } });
    expect(acme).not.toBeNull();
    if (!acme) throw new Error("Expected Acme Robotics fixture");
    const before = await businessSnapshot();

    let code: string | undefined;
    try {
      await prisma.account.delete({ where: { id: acme.id } });
    } catch (error: unknown) {
      if (typeof error === "object" && error !== null && "code" in error) {
        code = String(error.code);
      }
    }

    expect(code).toBe("P2003");
    expect(await businessSnapshot()).toEqual(before);
  });
});

async function businessSnapshot() {
  const accounts = await prisma.account.findMany({ orderBy: { name: "asc" } });
  const invoices = await prisma.invoice.findMany({ orderBy: { invoiceNumber: "asc" } });
  const accountNames = new Map(accounts.map((account) => [account.id, account.name]));
  return {
    accounts: accounts.map(
      ({ id: _id, createdAt: _created, updatedAt: _updated, ...row }) => row,
    ),
    invoices: invoices.map(
      ({ id: _id, accountId, createdAt: _created, updatedAt: _updated, ...row }) => ({
        ...row,
        accountName: accountNames.get(accountId),
      }),
    ),
    actionLogCount: await prisma.actionLog.count(),
    pendingActionCount: await prisma.pendingAction.count(),
  };
}
