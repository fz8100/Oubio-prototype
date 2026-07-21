import { dynamoDataSource } from "@/lib/data-source";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { seedDatabase } from "@/lib/services/seed-service";
import { invoiceFilterSchema, listInvoices } from "@/lib/queries/invoices";
import { listAccounts } from "@/lib/queries/accounts";
import { getNextInvoiceNumber } from "@/lib/services/invoice-numbering";
import { testData } from "./test-data";

beforeAll(async () => seedDatabase());
afterAll(async () => {
  // The DynamoDB document client uses internal connection pooling; no
  // explicit close hook is required between test runs.
});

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
    const rows = await listInvoices(dynamoDataSource, {
      dateFrom: "2026-07-01",
      dateTo: "2026-07-01",
    });
    expect(rows).toHaveLength(7);
    for (const row of rows) {
      expect(row.issuedAt.toISOString().slice(0, 10)).toBe("2026-07-01");
    }
  });

  it("uses strict greater-than amount filtering", async () => {
    const rows = await listInvoices(dynamoDataSource, {
      status: "Overdue",
      minimumAmountCents: 500000,
    });
    expect(rows).toHaveLength(2);
    expect(rows.reduce((sum, row) => sum + row.amountCents, 0)).toBe(2145000);
    expect(rows.some((row) => row.invoiceNumber === "INV-2026-1049")).toBe(false);
  });
});

describe("account aggregates and numbering", () => {
  it("returns exact open invoice aggregates", async () => {
    const rows = await listAccounts(dynamoDataSource, { search: "Acme" });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.openInvoiceCount).toBe(1);
    expect(rows[0]?.openInvoiceAmountCents).toBe(450000);
  });

  it("returns INV-2026-1055 after reset", async () => {
    await expect(getNextInvoiceNumber(dynamoDataSource)).resolves.toBe("INV-2026-1055");
  });
});

describe("transactional reset", () => {
  it("produces complete identical business snapshots", async () => {
    await seedDatabase();
    const first = await businessSnapshot();
    await seedDatabase();
    expect(await businessSnapshot()).toEqual(first);
  });

  it("rolls back a controlled mid-seed failure", async () => {
    await seedDatabase();
    const before = await businessSnapshot();

    await expect(
      seedDatabase({
        afterAccountsCreated: () => {
          throw new Error("Controlled seed failure");
        },
      }),
    ).rejects.toThrow("Controlled seed failure");

    expect(await businessSnapshot()).toEqual(before);
  });
});

async function businessSnapshot() {
  const accounts = await testData.accounts.listAll();
  const invoices = await testData.invoices.listAll();
  const accountNames = new Map(accounts.map((account) => [account.id, account.name]));
  const sortedAccounts = [...accounts].sort((a, b) => a.name.localeCompare(b.name));
  const sortedInvoices = [...invoices].sort((a, b) =>
    a.invoiceNumber.localeCompare(b.invoiceNumber),
  );
  const stripKeys = <T extends Record<string, unknown>>(row: T) => {
    const {
      PK: _PK,
      SK: _SK,
      GSI1PK: _g1,
      GSI1SK: _g2,
      GSI2PK: _g3,
      GSI2SK: _g4,
      GSI3PK: _g5,
      GSI3SK: _g6,
      id: _id,
      ...rest
    } = row;
    return rest;
  };
  return {
    accounts: sortedAccounts.map((row) =>
      stripKeys(row as unknown as Record<string, unknown>),
    ),
    invoices: sortedInvoices.map((row) => {
      const { accountId: _accountId, ...rest } = stripKeys(
        row as unknown as Record<string, unknown>,
      );
      return { ...rest, accountName: accountNames.get(row.accountId) };
    }),
    actionLogCount: await testData.actionLogs.countAll(),
    pendingActionCount: await testData.pendingActions.countAll(),
  };
}
