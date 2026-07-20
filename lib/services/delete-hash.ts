import { createHash } from "node:crypto";
import { z } from "zod";
import { SNAPSHOT_SCHEMA_VERSION } from "@/lib/snapshots/schema";

// ── Resolved delete payload schema ──

export const deletePayloadSchema = z
  .object({
    schemaVersion: z.literal(SNAPSHOT_SCHEMA_VERSION),
    targetId: z.string().min(1),
    invoiceNumber: z.string().min(1),
    accountId: z.string().min(1),
    accountName: z.string().min(1),
    amountCents: z.number().int().nonnegative().safe(),
    status: z.string().min(1),
    dueAt: z.string().min(1),
    expectedVersion: z.number().int().positive(),
  })
  .strict();

export type DeletePayload = z.infer<typeof deletePayloadSchema>;

// ── Canonical JSON hashing with stable key ordering ──

export function stableJsonStringify(value: unknown): string {
  if (value === null) return "null";
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : "null";
  }
  if (typeof value === "boolean") return String(value);
  if (Array.isArray(value)) {
    const items = value.map((v) => stableJsonStringify(v));
    return `[${items.join(",")}]`;
  }
  if (typeof value === "object") {
    const keys = Object.keys(value as Record<string, unknown>).sort();
    const pairs = keys.map(
      (k) =>
        `${JSON.stringify(k)}:${stableJsonStringify((value as Record<string, unknown>)[k])}`,
    );
    return `{${pairs.join(",")}}`;
  }
  return JSON.stringify(value);
}

export function hashPayload(payload: DeletePayload): string {
  const canonical = stableJsonStringify(payload);
  return createHash("sha256").update(canonical).digest("hex");
}

// ── Payload validation ──

export function validateDeletePayload(pendingAction: {
  id: string;
  status: string;
  payloadHash: string;
  resolvedPayload: string;
}): DeletePayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(pendingAction.resolvedPayload);
  } catch {
    throw new Error("Payload hash mismatch");
  }
  const payload = deletePayloadSchema.safeParse(parsed);
  if (!payload.success) {
    throw new Error("Payload hash mismatch");
  }
  const recomputedHash = hashPayload(payload.data);
  if (recomputedHash !== pendingAction.payloadHash) {
    throw new Error("Payload hash mismatch");
  }
  return payload.data;
}
