import { describe, expect, it } from "vitest";
import { buildSessionState } from "@/lib/session/seed";
import { SessionDataSource } from "@/lib/data-source/session-source";
import { dynamoDataSource, getDataSource, runWithDataSource } from "@/lib/data-source";

describe("AsyncLocalStorage context", () => {
  it("returns the dynamo singleton outside a run call", () => {
    expect(getDataSource()).toBe(dynamoDataSource);
  });

  it("returns the provided source inside runWithDataSource", async () => {
    const ds = new SessionDataSource(buildSessionState());
    await runWithDataSource(ds, async () => {
      expect(getDataSource()).toBe(ds);
    });
  });

  it("does not leak across awaited microtasks", async () => {
    const ds = new SessionDataSource(buildSessionState());
    await runWithDataSource(ds, async () => {
      await Promise.resolve();
      expect(getDataSource()).toBe(ds);
    });
    expect(getDataSource()).toBe(dynamoDataSource);
  });

  it("isolates concurrent runWithDataSource calls", async () => {
    const a = new SessionDataSource(buildSessionState());
    const b = new SessionDataSource(buildSessionState());
    await Promise.all([
      runWithDataSource(a, async () => {
        await new Promise((r) => setTimeout(r, 5));
        expect(getDataSource()).toBe(a);
      }),
      runWithDataSource(b, async () => {
        await new Promise((r) => setTimeout(r, 1));
        expect(getDataSource()).toBe(b);
      }),
    ]);
  });
});
