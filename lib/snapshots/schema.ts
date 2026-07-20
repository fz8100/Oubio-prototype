import { z } from "zod";
import { dateOnlySchema } from "../date-only";

// ── Account Snapshot ──

const accountStatusEnum = z.enum(["Lead", "Active", "At Risk", "Churned"]);

const accountPlanEnum = z.enum(["Starter", "Growth", "Scale"]);

export const SNAPSHOT_SCHEMA_VERSION = 1 as const;

export const accountSnapshotSchema = z
  .object({
    schemaVersion: z.literal(SNAPSHOT_SCHEMA_VERSION),
    name: z.string().min(1),
    industry: z.string().min(1),
    ownerName: z.string().min(1),
    status: accountStatusEnum,
    plan: accountPlanEnum,
    mrrCents: z.number().int().nonnegative().safe(),
    contactName: z.string().min(1),
    contactEmail: z.string().email(),
  })
  .strict();

export type AccountSnapshot = z.infer<typeof accountSnapshotSchema>;

// ── Invoice Snapshot ──

const invoiceStatusEnum = z.enum(["Draft", "Pending", "Overdue", "Paid"]);

export const invoiceSnapshotSchema = z
  .object({
    schemaVersion: z.literal(SNAPSHOT_SCHEMA_VERSION),
    invoiceNumber: z.string().min(1).optional(),
    accountId: z.string().min(1),
    amountCents: z.number().int().nonnegative().safe(),
    status: invoiceStatusEnum,
    description: z.string().min(1),
    issuedAt: dateOnlySchema,
    dueAt: dateOnlySchema,
  })
  .strict();

export type InvoiceSnapshot = z.infer<typeof invoiceSnapshotSchema>;

// ── Restore payloads (mutable business fields only) ──

export const invoiceRestoreSchema = z
  .object({
    accountId: z.string().min(1),
    amountCents: z.number().int().nonnegative().safe(),
    status: invoiceStatusEnum,
    issuedAt: dateOnlySchema,
    dueAt: dateOnlySchema,
    description: z.string().min(1),
  })
  .strict();

export type InvoiceRestorePayload = z.infer<typeof invoiceRestoreSchema>;
