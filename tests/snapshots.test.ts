import { describe, expect, it } from "vitest";
import {
  accountSnapshotSchema,
  invoiceRestoreSchema,
  invoiceSnapshotSchema,
  SNAPSHOT_SCHEMA_VERSION,
} from "@/lib/snapshots/schema";

const validAccountSnapshot = {
  schemaVersion: SNAPSHOT_SCHEMA_VERSION,
  name: "Acme Robotics",
  industry: "Manufacturing",
  ownerName: "Maya Chen",
  status: "Active" as const,
  plan: "Scale" as const,
  mrrCents: 1_250_000,
  contactName: "Olivia Brooks",
  contactEmail: "olivia@acmerobotics.example",
};

const validInvoiceSnapshot = {
  schemaVersion: SNAPSHOT_SCHEMA_VERSION,
  accountId: "acc-1",
  amountCents: 1_250_000,
  status: "Pending" as const,
  description: "Platform subscription",
  issuedAt: "2026-07-01",
  dueAt: "2026-07-24",
};

describe("versioned snapshot schemas", () => {
  it("accepts current Account and Invoice snapshot versions", () => {
    expect(accountSnapshotSchema.parse(validAccountSnapshot).mrrCents).toBe(1_250_000);
    expect(invoiceSnapshotSchema.parse(validInvoiceSnapshot).amountCents).toBe(1_250_000);
  });

  it("rejects missing or unsupported snapshot versions", () => {
    const { schemaVersion: _schemaVersion, ...unversioned } = validAccountSnapshot;
    expect(() => accountSnapshotSchema.parse(unversioned)).toThrow();
    expect(() =>
      accountSnapshotSchema.parse({ ...validAccountSnapshot, schemaVersion: 2 }),
    ).toThrow();
  });

  it("rejects database-managed and unknown fields", () => {
    expect(() =>
      accountSnapshotSchema.parse({ ...validAccountSnapshot, id: "account-1" }),
    ).toThrow();
    expect(() =>
      invoiceSnapshotSchema.parse({ ...validInvoiceSnapshot, version: 4 }),
    ).toThrow();
  });

  it("rejects malformed business values", () => {
    expect(() =>
      accountSnapshotSchema.parse({ ...validAccountSnapshot, contactEmail: "invalid" }),
    ).toThrow();
    expect(() =>
      accountSnapshotSchema.parse({ ...validAccountSnapshot, mrrCents: -1 }),
    ).toThrow();
    expect(() =>
      invoiceSnapshotSchema.parse({ ...validInvoiceSnapshot, dueAt: "2026-02-30" }),
    ).toThrow();
    expect(() =>
      invoiceSnapshotSchema.parse({ ...validInvoiceSnapshot, status: "Unknown" }),
    ).toThrow();
  });
});

describe("Invoice restore schema", () => {
  const restorePayload = {
    accountId: "acc-1",
    amountCents: 1_250_000,
    status: "Pending" as const,
    issuedAt: "2026-07-01",
    dueAt: "2026-07-24",
    description: "Platform subscription",
  };

  it("accepts only mutable business fields", () => {
    expect(invoiceRestoreSchema.parse(restorePayload)).toEqual(restorePayload);
  });

  it.each(["id", "version", "createdAt", "updatedAt"])(
    "rejects database-managed field %s",
    (field) => {
      expect(() =>
        invoiceRestoreSchema.parse({ ...restorePayload, [field]: "forbidden" }),
      ).toThrow();
    },
  );
});
