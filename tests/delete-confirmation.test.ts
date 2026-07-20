import { describe, expect, it } from "vitest";
import {
  stableJsonStringify,
  hashPayload,
  deletePayloadSchema,
  validateDeletePayload,
  type DeletePayload,
} from "@/lib/services/delete-hash";
import { SNAPSHOT_SCHEMA_VERSION } from "@/lib/snapshots/schema";

const samplePayload: DeletePayload = {
  schemaVersion: SNAPSHOT_SCHEMA_VERSION,
  targetId: "inv-123",
  invoiceNumber: "INV-2026-1052",
  accountId: "acc-456",
  accountName: "Summit Freight",
  amountCents: 185000,
  status: "Pending",
  dueAt: "Aug 4, 2026",
  expectedVersion: 3,
};

describe("stableJsonStringify", () => {
  it("produces identical JSON regardless of key order", () => {
    const a = stableJsonStringify({ b: 2, a: 1 });
    const b = stableJsonStringify({ a: 1, b: 2 });
    expect(a).toBe(b);
  });

  it("sorts nested object keys", () => {
    const result = stableJsonStringify({ z: { c: 3, a: 1 } });
    expect(result).toBe('{"z":{"a":1,"c":3}}');
  });

  it("handles arrays (preserves order)", () => {
    const result = stableJsonStringify(["z", "a"]);
    expect(result).toBe('["z","a"]');
  });

  it("handles null and primitives", () => {
    expect(stableJsonStringify(null)).toBe("null");
    expect(stableJsonStringify(42)).toBe("42");
    expect(stableJsonStringify("hello")).toBe('"hello"');
  });
});

describe("hashPayload", () => {
  it("produces a consistent SHA-256 hash", () => {
    const hash1 = hashPayload(samplePayload);
    const hash2 = hashPayload(samplePayload);
    expect(hash1).toBe(hash2);
    expect(hash1).toHaveLength(64); // SHA-256 hex length
  });

  it("produces different hash for different payloads", () => {
    const hash1 = hashPayload(samplePayload);
    const hash2 = hashPayload({
      ...samplePayload,
      expectedVersion: 4,
    });
    expect(hash1).not.toBe(hash2);
  });
});

describe("deletePayloadSchema", () => {
  it("validates a correct payload", () => {
    const result = deletePayloadSchema.safeParse(samplePayload);
    expect(result.success).toBe(true);
  });

  it("rejects missing schemaVersion", () => {
    const { schemaVersion: _, ...rest } = samplePayload;
    const result = deletePayloadSchema.safeParse(rest);
    expect(result.success).toBe(false);
  });

  it("rejects negative amountCents", () => {
    const result = deletePayloadSchema.safeParse({
      ...samplePayload,
      amountCents: -1,
    });
    expect(result.success).toBe(false);
  });

  it("rejects expectedVersion of 0", () => {
    const result = deletePayloadSchema.safeParse({
      ...samplePayload,
      expectedVersion: 0,
    });
    expect(result.success).toBe(false);
  });

  it("rejects empty targetId", () => {
    const result = deletePayloadSchema.safeParse({
      ...samplePayload,
      targetId: "",
    });
    expect(result.success).toBe(false);
  });
});

describe("validateDeletePayload", () => {
  it("returns the payload when hash matches", () => {
    const hash = hashPayload(samplePayload);
    const pending = {
      id: "pa-1",
      status: "PENDING",
      payloadHash: hash,
      resolvedPayload: JSON.stringify(samplePayload),
    };
    const result = validateDeletePayload(pending);
    expect(result).toEqual(samplePayload);
  });

  it("throws on hash mismatch", () => {
    const wrongHash = hashPayload({
      ...samplePayload,
      expectedVersion: 99,
    });
    const pending = {
      id: "pa-1",
      status: "PENDING",
      payloadHash: wrongHash,
      resolvedPayload: JSON.stringify(samplePayload),
    };
    expect(() => validateDeletePayload(pending)).toThrow("Payload hash mismatch");
  });

  it("throws on invalid JSON", () => {
    const hash = hashPayload(samplePayload);
    const pending = {
      id: "pa-1",
      status: "PENDING",
      payloadHash: hash,
      resolvedPayload: "not-json",
    };
    expect(() => validateDeletePayload(pending)).toThrow();
  });

  it("throws on malformed payload", () => {
    const hash = hashPayload(samplePayload);
    const pending = {
      id: "pa-1",
      status: "PENDING",
      payloadHash: hash,
      resolvedPayload: JSON.stringify({ ...samplePayload, expectedVersion: -1 }),
    };
    expect(() => validateDeletePayload(pending)).toThrow();
  });
});
