import { GetCommand, PutCommand, UpdateCommand, DeleteCommand } from "@aws-sdk/lib-dynamodb";
import { docClient, TABLE_NAME } from "@/lib/dynamo/client";
import { getAppNow } from "@/lib/dates";
import { isTestEnv } from "@/lib/env";
import { buildSessionState } from "@/lib/session/seed";
import {
  isSessionExpired,
  SESSION_IDLE_MS,
  type SessionState,
} from "@/lib/session/types";
import {
  serializeSessionState,
  deserializeSessionState,
} from "@/lib/session/serialization";

const GLOBAL_STORE_KEY = "__oubioSessionStore__" as const;
const GLOBAL_TIMER_KEY = "__oubioSessionCleanupTimer__" as const;

const SESSION_PK_PREFIX = "SESSION#" as const;

function sessionKey(sessionId: string): { PK: string; SK: string } {
  return { PK: `${SESSION_PK_PREFIX}${sessionId}`, SK: `${SESSION_PK_PREFIX}${sessionId}` };
}

function getGlobalMap(): Map<string, SessionState> {
  const g = globalThis as Record<string, unknown>;
  let store = g[GLOBAL_STORE_KEY];
  if (!store || !(store instanceof Map)) {
    store = new Map<string, SessionState>();
    g[GLOBAL_STORE_KEY] = store;
  }
  return store as Map<string, SessionState>;
}

function shouldPersistToDynamo(): boolean {
  return !isTestEnv();
}

/**
 * In-memory session store with optional DynamoDB persistence for
 * cross-Lambda instance sharing on AWS Amplify.
 *
 * - L1 cache: `globalThis` Map (fast, survives Next.js HMR).
 * - L2 store: DynamoDB `oubio-demo` table (durable across Lambda instances).
 *
 * In test environments, DynamoDB persistence is skipped so tests run
 * against the in-memory store only.
 */
export class SessionStore {
  private readonly store: Map<string, SessionState>;

  constructor() {
    this.store = getGlobalMap();
    this.installCleanupTimer();
  }

  // ── Lifecycle ──────────────────────────────────────────────

  /** Create a new session, store it, and return it. */
  async create(): Promise<SessionState> {
    const state = buildSessionState();
    this.store.set(state.id, state);

    if (shouldPersistToDynamo()) {
      await this.persistToDynamo(state).catch((err: unknown) => {
        console.error("[SessionStore] DynamoDB write failed on create:", err);
      });
    }

    return state;
  }

  /**
   * Retrieve a session by id.
   * Checks L1 cache first; falls back to DynamoDB on cache miss.
   * Does NOT bump lastActivityAt.
   */
  async get(sessionId: string): Promise<SessionState | undefined> {
    const cached = this.store.get(sessionId);
    if (cached) return cached;

    if (!shouldPersistToDynamo()) return undefined;

    try {
      const item = await docClient.send(
        new GetCommand({
          TableName: TABLE_NAME,
          Key: sessionKey(sessionId),
          ConsistentRead: true,
        }),
      );

      if (!item.Item || item.Item.entityType !== "SESSION") return undefined;

      const data = item.Item.data;
      if (!data || typeof data !== "object") return undefined;

      const state = deserializeSessionState(data as unknown as Parameters<typeof deserializeSessionState>[0]);

      // Verify not expired before caching
      if (isSessionExpired(state, getAppNow())) {
        // Best-effort delete of expired session
        await this.deleteFromDynamo(sessionId).catch((err: unknown) => {
          console.error("[SessionStore] DynamoDB delete on expired session failed:", err);
        });
        return undefined;
      }

      this.store.set(sessionId, state);
      return state;
    } catch (err: unknown) {
      console.error("[SessionStore] DynamoDB read failed:", err);
      return undefined;
    }
  }

  /**
   * Update `lastActivityAt` and `expiresAt` for sliding expiration.
   * Called by `withSession` on every authenticated request.
   */
  async touch(sessionId: string, now: Date): Promise<void> {
    const state = this.store.get(sessionId);
    if (!state) return;

    state.lastActivityAt = now.toISOString();
    state.expiresAt = new Date(now.getTime() + SESSION_IDLE_MS).toISOString();

    if (shouldPersistToDynamo()) {
      await this.updateDynamoTimestamps(sessionId, state.lastActivityAt, state.expiresAt).catch((err: unknown) => {
        console.error("[SessionStore] DynamoDB update on touch failed:", err);
      });
    }
  }

  /**
   * Re-seed the session in-place, keeping the same session id.
   * The `createdAt` timestamp is preserved; all maps are replaced.
   * Returns the new state, or `undefined` if the id is unknown.
   */
  async resetSession(sessionId: string): Promise<SessionState | undefined> {
    const old = this.store.get(sessionId);
    if (!old) return undefined;

    const now = getAppNow();
    const fresh = buildSessionState(now);

    const newState: SessionState = {
      ...fresh,
      id: old.id,
      createdAt: old.createdAt,
    };

    this.store.set(sessionId, newState);

    if (shouldPersistToDynamo()) {
      await this.persistToDynamo(newState).catch((err: unknown) => {
        console.error("[SessionStore] DynamoDB write on reset failed:", err);
      });
    }

    return newState;
  }

  /** Remove a session from both L1 and DynamoDB. Returns true if the session existed in L1. */
  async evict(sessionId: string): Promise<boolean> {
    const existed = this.store.delete(sessionId);

    if (shouldPersistToDynamo()) {
      await this.deleteFromDynamo(sessionId).catch((err: unknown) => {
        console.error("[SessionStore] DynamoDB delete on evict failed:", err);
      });
    }

    return existed;
  }

  /** Evict all sessions whose `expiresAt` is older than `now`. Returns the count evicted. */
  async evictIdle(now: Date): Promise<number> {
    let count = 0;
    for (const [id, state] of this.store) {
      if (isSessionExpired(state, now)) {
        this.store.delete(id);
        count++;
      }
    }
    return count;
  }

  /** Remove every session from L1 (used by test reset). Does not touch DynamoDB. */
  evictAll(): void {
    this.store.clear();
  }

  /** Number of sessions in the L1 cache (approximate). */
  size(): number {
    return this.store.size;
  }

  // ── DynamoDB helpers ───────────────────────────────────────

  private async persistToDynamo(state: SessionState): Promise<void> {
    const serialized = serializeSessionState(state);
    // TTL uses real wall-clock time, not demo clock. Demo sessions have
    // expiresAt in demo time (which may be far in the past relative to real
    // time), so using demo expiresAt as TTL would cause DynamoDB to
    // immediately expire and delete every item it receives.
    const ttl = Math.floor((Date.now() + SESSION_IDLE_MS) / 1000);

    await docClient.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: {
          PK: `${SESSION_PK_PREFIX}${state.id}`,
          SK: `${SESSION_PK_PREFIX}${state.id}`,
          entityType: "SESSION",
          data: serialized,
          ttl,
        },
      }),
    );
  }

  private async updateDynamoTimestamps(
    sessionId: string,
    lastActivityAt: string,
    expiresAt: string,
  ): Promise<void> {
    // TTL uses real wall-clock time for the same reason as persistToDynamo.
    const ttl = Math.floor((Date.now() + SESSION_IDLE_MS) / 1000);

    await docClient.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: sessionKey(sessionId),
        UpdateExpression: "SET #ttl = :ttl, #data.#la = :la, #data.#ex = :ex",
        ExpressionAttributeNames: {
          "#la": "lastActivityAt",
          "#ex": "expiresAt",
          "#ttl": "ttl",
          "#data": "data",
        },
        ExpressionAttributeValues: {
          ":la": lastActivityAt,
          ":ex": expiresAt,
          ":ttl": ttl,
        },
      }),
    );
  }

  private async deleteFromDynamo(sessionId: string): Promise<void> {
    await docClient.send(
      new DeleteCommand({
        TableName: TABLE_NAME,
        Key: sessionKey(sessionId),
      }),
    );
  }

  // ── Cleanup timer ──────────────────────────────────────────

  private installCleanupTimer(): void {
    const g = globalThis as Record<string, unknown>;
    if (g[GLOBAL_TIMER_KEY] !== undefined) return;
    if (isTestEnv()) return;

    const timerId = setInterval(() => {
      void this.evictIdle(getAppNow());
    }, 60_000);

    g[GLOBAL_TIMER_KEY] = timerId;

    process.on("beforeExit", () => {
      clearInterval(timerId);
    });
  }
}
