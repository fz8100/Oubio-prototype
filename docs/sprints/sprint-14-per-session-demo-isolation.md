# Sprint 14 — Per-Session Demo Data Isolation

**Plan version:** 1.0
**Status:** Ready for DeepSeek V4 Flash implementation
**Reviewer/repair gate:** Codex (minimax-m3)
**Mandatory quality policy:** `$strict-code-generation` (`C:\Users\faiza\.codex\skills\strict-code-generation\SKILL.md` and `references\standards.md`)

## DeepSeek instruction

You are implementing a single sprint. Do not start any other sprint. Do not skip, defer, or silently disable any requirement. Every requirement ID below is a non-negotiable acceptance criterion. If a requirement is unclear, read the linked file or section before guessing. If you must make an architectural choice, write it into the implementation checklist and explain it in the final implementation report.

### Required reading order

1. `C:\Saas\Oubio\AGENTS.md`
2. `$strict-code-generation` and `references\standards.md` — read in full before writing any code
3. `C:\Saas\Oubio\docs\sprints\shared-execution-rules.md`
4. This file
5. Only the canonical specification sections named in this sprint (see "Canonical specification sections" below) when resolving ambiguity

### Mandatory rules (do not skip)

- TypeScript `strict: true`; no `any`, explicit or implicit.
- Use `unknown` at untrusted boundaries; narrow via Zod or type guards.
- Use `??` for nullish fallback.
- Authored implementation files must be at or below 300 lines. Split before exceeding.
- One primary responsibility per file.
- Validate every untrusted payload at runtime (request body, query, route param, cookie, model output, env, persisted JSON).
- Validate environment values once in `lib/env.ts`; do not scatter direct `process.env` reads.
- Return the typed `ApiResponse<T>` envelope from every API.
- Mutations are atomic at the service boundary: build a single state transition per call, write it, then write the `ActionLog` (or `PendingAction`) in the same transaction.
- Use expected-version optimistic concurrency for every versioned write and undo.
- Money is integer minor units (`mrrCents`, `amountCents`).
- Use shared UTC/date-only helpers and `getAppNow()`. Do not call `new Date()` directly in business code.
- All user-visible text, errors, toasts, accessibility labels go through `t("namespace.key")`. No hardcoded user-visible copy in components.
- Use the shared `Button`, `Card`, `Typography`, `Badge`, `Dialog`, `Input`, `Select` primitives. No raw `<button>`, `<input>`, `<select>` in screens.
- Keyboard operation, focus rings, focus trap/restore for dialogs, WCAG AA contrast, `prefers-reduced-motion`.
- All test names, comments, commit messages, and implementation reports in English.
- `prettier --write` every changed file before commit.

## Goal

Replace the home page's two CTAs (`Overview` disabled, `Oubio Workspace`) with a single **Start Demo** CTA. Every visitor gets an isolated, in-memory session that is seeded with the canonical fixture. All reads and writes during the session are scoped to that session. When the session ends (idle timeout, explicit end, or tab close), all of that session's data is wiped. New visitors always receive fresh data. The hosted AWS Amplify build runs without writing to DynamoDB during the demo flow; DynamoDB remains the source of truth for the `demo:reset`, `demo:verify`, and `sprint:01:verify` scripts.

## Canonical specification sections

Product context A–K, Sections 1.1, 1.4, 4 (Routes), 5 (Data model, versions, money, clock, snapshots), 6 (Exact seed data and derived assertions), 18 (Hosting and durability), 24 (Sandbox), 28 (Final acceptance). Use these as the product source of truth when resolving any conflict with the existing code.

## Dependencies

Sprints 00–13 accepted. The DynamoDB-backed `lib/dynamo/` layer is the existing implementation; the new `lib/data-source/` abstraction must wrap it without changing the entity types, GSI layout, or seed fixtures.

---

## Architecture (you must implement this exactly)

```
HTTP request
   |
   v
middleware.ts  -- reads cookie "oubio_sid"
   |             -- if route requires session and cookie missing -> redirect to "/"
   |             -- if route requires session and cookie present -> enter AsyncLocalStorage
   |                  context { sessionId, sessionState } before calling next()
   v
route handler / page (server)
   |
   |  getDataSource()  ----> reads AsyncLocalStorage context
   |                         - if session context present -> SessionDataSource(state)
   |                         - if no context              -> DynamoDataSource
   v
queries / services  -- always receive a DataSource parameter (no module singletons)
   |
   v
DataSource interface  --> SessionDataSource (in-memory Map<id, item>)
                       \-> DynamoDataSource  (delegates to lib/dynamo/repositories/*)
```

Two hard rules that every file must follow:

1. **No module-level singleton data access.** `import { accounts } from "@/lib/dynamo"` for read/write is removed everywhere except `lib/dynamo/index.ts` (the public factory) and the `scripts/*.ts` CLI tools. All route handlers, queries, and services call `getDataSource()` (or accept a `DataSource` argument).
2. **The seed dataset is loaded once at session creation from `lib/dynamo/seed-data.ts` (the `ACCOUNTS` and `INVOICES` constants).** The session never reaches into DynamoDB at read time. `seedDatabase()` (the transactional wipe-and-recreate used by `demo:reset` and `sprint:01:verify`) stays exactly as it is.

---

## Requirements

Every checkbox is an acceptance criterion. Do not check it off unless the verification command in the same section passes.

### Home page (`app/page.tsx`)

- [ ] **S14-001** Remove the disabled `Overview` button and the `Oubio Workspace` link button. The home page renders exactly one primary CTA.
- [ ] **S14-002** The CTA label is localized as `t("navigation.startDemo")` with value `"Start Demo"`. Add the key to `locales/en/navigation.json`.
- [ ] **S14-003** The CTA is rendered as a real `<Button>` (not a raw `<button>` or `<Link>`) and is keyboard-operable with a visible focus ring.
- [ ] **S14-004** Below the CTA, show a small `Badge` with text `t("demo.sessionIsolated")` (new key, value `"Your session is isolated"`), placed under the existing `t("demo.demoDataIndicator")` badge.
- [ ] **S14-005** The CTA is a client component that POSTs to `/api/oubio/session/start` via `apiRequest` and then `router.push("/crm")` on success. Show a transient error surface if the POST returns non-OK.
- [ ] **S14-006** If the visitor already has a valid `oubio_sid` cookie, the home page server-component renders a different client CTA: `t("navigation.resumeDemo")` with value `"Resume demo"`, which calls `router.push("/crm")` directly (no POST).
- [ ] **S14-007** All copy uses the localization system. No hardcoded user-visible strings in `app/page.tsx` or its child client component.

### Session lifecycle

- [ ] **S14-010** `POST /api/oubio/session/start` creates a new `SessionState` (see "Types" below), generates a fresh `sessionId` (UUID v4 via `crypto.randomUUID()`), stores it in the `SessionStore`, sets the `oubio_sid` cookie, and returns `{ ok: true, data: { sessionId, expiresAt } }`.
- [ ] **S14-011** The `oubio_sid` cookie is `HttpOnly`, `SameSite=Lax`, `Secure` in production (`process.env.NODE_ENV === "production"`), `Path=/`, `Max-Age=1800` (30 minutes, sliding). Each successful authenticated response refreshes the `Max-Age`.
- [ ] **S14-012** `POST /api/oubio/session/end` reads the cookie, calls `SessionStore.evict(sessionId)`, clears the cookie, and returns `{ ok: true }`. Idempotent: a missing/expired cookie is treated as success.
- [ ] **S14-013** `POST /api/oubio/session/reset` reads the cookie, calls `SessionStore.resetSession(sessionId)` (wipe + re-seed from `lib/dynamo/seed-data.ts`), refreshes the cookie `Max-Age`, and returns `{ ok: true, data: { sessionId, expiresAt } }`. The session keeps the same `sessionId`; the underlying data is replaced.
- [ ] **S14-014** `GET /api/oubio/session` returns `{ ok: true, data: { active: boolean, expiresAt?: string } }`. If the cookie is missing or the session is not in the store, `active` is `false` and `expiresAt` is omitted.
- [ ] **S14-015** All four session routes validate their inputs with Zod (empty body for `start`, `end`, `reset`; no body for `GET`). A bad request returns the standard `validationError` envelope.
- [ ] **S14-016** A periodic cleanup timer (started once per server process via `globalThis`) evicts any session whose `lastActivityAt` is older than 30 minutes. Interval: 60 seconds. Implemented in `lib/session/cleanup.ts` and invoked from `lib/session/store.ts` module init.
- [ ] **S14-017** The cookie `Max-Age` is always equal to `(session.expiresAt - now) / 1000` rounded down. A cookie whose backing session has been evicted is treated as missing.

### DataSource abstraction

- [ ] **S14-020** New file `lib/data-source/types.ts` exports:
  ```ts
  export interface DataSource {
    readonly source: "dynamo" | "session";
    readonly accounts: SessionAccountRepo;     // see Account repo contract below
    readonly invoices: SessionInvoiceRepo;
    readonly actionLogs: SessionActionLogRepo;
    readonly pendingActions: SessionPendingActionRepo;
    readonly counters: SessionCounterRepo;
    wipe(): Promise<void>;                     // dynamo: seedDatabase(); session: re-seed from seed-data.ts
  }
  ```
  Each `*Repo` is the existing public method surface of the current repository class. The contract for every method is documented inline in `lib/data-source/types.ts` using JSDoc that matches the current behavior exactly. See "Repository contract" below.
- [ ] **S14-021** `lib/data-source/dynamo-source.ts` exports a `DynamoDataSource` class. Each method delegates to the corresponding `lib/dynamo/repositories/*` singleton. `wipe()` calls `seedDatabase()`. The class is constructed once at module load and exported as a singleton `dynamoDataSource`.
- [ ] **S14-022** `lib/data-source/session-source.ts` exports a `SessionDataSource` class whose constructor takes a `SessionState`. Every method is implemented in memory against the `SessionState` Maps. `wipe()` replaces the state with a fresh `buildSessionState()` (see "Types"). Conditional `expectedVersion` checks (`#v = :expectedVersion`) throw `Error("Account not found")` / `Error("Invoice not found")` matching the current DynamoDB behavior.
- [ ] **S14-023** `lib/data-source/context.ts` exports:
  ```ts
  export function runWithDataSource<T>(ds: DataSource, fn: () => Promise<T> | T): Promise<T>;
  export function getDataSource(): DataSource;
  ```
  Uses `node:async_hooks` `AsyncLocalStorage`. `getDataSource()` returns the `dynamoDataSource` singleton if no context is set.
- [ ] **S14-024** `lib/data-source/index.ts` exports `getDataSource`, `runWithDataSource`, `dynamoDataSource`, and the `DataSource` type. It does NOT export `accounts`/`invoices`/`actionLogs`/`pendingActions` as singletons.
- [ ] **S14-025** `lib/dynamo/index.ts` is reduced to a re-export shim that throws if anyone tries to import the old singletons:
  ```ts
  export const accounts = new Proxy({}, { get() { throw new Error("Use getDataSource().accounts from lib/data-source"); } });
  ```
  Apply the same shape to `invoices`, `actionLogs`, `pendingActions`, `counters`. This is a safety net so the next refactor can find every stale call site. Remove the shim once `npx vitest run` and `npx tsc --noEmit` are both green.

### SessionState + SessionStore

- [ ] **S14-030** `lib/session/types.ts` exports:
  ```ts
  export interface SessionState {
    id: string;
    createdAt: string;        // ISO 8601 UTC
    lastActivityAt: string;   // ISO 8601 UTC
    expiresAt: string;        // ISO 8601 UTC
    accounts: Map<string, AccountItem>;
    invoices: Map<string, InvoiceItem>;
    actionLogs: Map<string, ActionLogItem>;
    pendingActions: Map<string, PendingActionItem>;
    accountIdByName: Map<string, string>;
    invoiceIdByNumber: Map<string, string>;
    invoiceIdsByAccount: Map<string, Set<string>>;
    actionLogIdsByTarget: Map<string, string[]>;   // targetId -> [actionLogId, ...] in creation order
  }
  ```
- [ ] **S14-031** `lib/session/seed.ts` exports `buildSessionState(now: Date): SessionState`. It uses `getAppNow()` for `now`, generates stable CUIDs (reuse `lib/dynamo/ids.ts#newId`), and builds the four indexes in O(n) over the seed. The function is pure and unit-testable.
- [ ] **S14-032** `lib/session/store.ts` exports a `SessionStore` class with:
  ```ts
  class SessionStore {
    get(sessionId: string): SessionState | undefined;
    create(): SessionState;                       // builds a fresh session, stores it, returns it
    resetSession(sessionId: string): SessionState | undefined;  // re-seeds in place, returns new state
    evict(sessionId: string): boolean;           // returns true if removed
    evictIdle(now: Date): number;                // returns count evicted
    size(): number;
  }
  ```
  The class stores the Map on `globalThis` (key: `__oubioSessionStore__`) so it survives Next.js HMR. It also installs the periodic cleanup timer (S14-016) on first construction.
- [ ] **S14-033** `lib/session/index.ts` exports a singleton `sessionStore: SessionStore` plus `getSession`, `requireSession`, `buildSessionState`.

### Refactor existing repos usage

- [ ] **S14-040** Every file in `app/api/**/route.ts` that currently does `import { accounts, invoices, ... } from "@/lib/dynamo"` is changed to:
  ```ts
  import { getDataSource } from "@/lib/data-source";
  ```
  Inside the handler, call `getDataSource()` once and pass the resulting `DataSource` to the queries/services.
- [ ] **S14-041** Every file in `lib/queries/*.ts` is refactored so each exported function accepts a `DataSource` as its first parameter. The old top-level `import { accounts } from "@/lib/dynamo"` is removed. Affected files: `lib/queries/accounts.ts`, `lib/queries/invoices.ts`, `lib/queries/dashboard.ts`, `lib/queries/history.ts`. The default export pattern used by the existing code is preserved where it makes sense, but the function signature is now `(ds: DataSource, ...args)`.
- [ ] **S14-042** Every file in `lib/services/*.ts` that calls a repository directly accepts a `DataSource` as its first parameter and forwards it to any internal call. Affected files (at minimum): `lib/services/invoice-create.ts`, `lib/services/invoice-update.ts`, `lib/services/delete-invoice.ts`, `lib/services/delete-restore.ts`, `lib/services/invoice-undo.ts`, `lib/services/invoice-undo-create.ts`, `lib/services/invoice-undo-blocked.ts`, `lib/services/invoice-numbering.ts`, `lib/services/delete-run-handler.ts`, `lib/services/undo-run-handler.ts`. Each refactor must keep the existing exported function names and types intact (add the new param as the first argument) so the call sites in `app/api/**` only need to add the DataSource argument.
- [ ] **S14-043** `lib/dynamo/repositories/*.ts` are NOT modified. They remain the single DynamoDB-backed implementation. `lib/dynamo/seed-data.ts` is NOT modified. `lib/services/seed-service.ts` is NOT modified (still used by the `demo:reset` / `verify` scripts and the founder reset).
- [ ] **S14-044** `tests/test-data.ts` is updated to expose `getDataSource()` instead of the four singleton repos. Any test that did `testData.accounts.create(...)` becomes `testData.accounts.create(...)` via the `DataSource.accounts` interface (same call shape, different lookup). Every existing test that uses `testData` must compile and pass without test-level changes beyond the import.
- [ ] **S14-045** `tests/global-setup.ts` keeps calling `seedDatabase()` so the verify scripts and existing test suite remain green against the real DynamoDB. The new session layer is exercised by its own dedicated tests (see "Test plan").

### Route protection

- [ ] **S14-050** New file `middleware.ts` at the repo root. It runs on every request matching the `matcher` (see below). For each request:
  1. Read the `oubio_sid` cookie. If missing and the request URL starts with any of `/crm`, `/workspace`, or `/api/oubio/` (excluding `/api/oubio/session/start`, `/api/oubio/session/end`, `/api/oubio/session/reset`, `/api/oubio/session`, `/api/oubio/reset`), respond with `NextResponse.redirect(new URL("/", request.url))` for HTML requests or `NextResponse.json({ ok: false, error: { code: "NO_SESSION", ... } }, { status: 401 })` for `/api/oubio/*` requests.
  2. If the cookie is present, look up the session in the store. If it is not present (evicted or never existed), clear the cookie and either redirect (HTML) or return 401 (`/api/oubio/*`).
  3. Otherwise, do nothing. The route handler is responsible for calling `getDataSource()` to pull the active `SessionDataSource`. The middleware does NOT enter the AsyncLocalStorage context itself (Next.js middleware runs in the Edge runtime where `node:async_hooks` is unreliable). The route-level helper does that.
- [ ] **S14-051** The `matcher` array in `middleware.ts` is:
  ```ts
  export const config = { matcher: ["/crm/:path*", "/workspace/:path*", "/api/oubio/:path*"] };
  ```
- [ ] **S14-052** A new helper `lib/session/with-session.ts` exports `withSession(handler: RouteHandler): RouteHandler` that wraps a Next.js App Router route handler. It:
  1. Reads the `oubio_sid` cookie.
  2. If the cookie is missing or the session is missing, returns the same 401/redirect response the middleware would.
  3. Otherwise calls `runWithDataSource(new SessionDataSource(state), () => handler(request, ctx))` and returns the result.
  Use it like:
  ```ts
  export const POST = withSession(async (request) => { ... });
  ```
  Apply it to every route handler under `/app/api/oubio/**` EXCEPT the session lifecycle routes (`start`, `end`, `reset`, `GET session`).
- [ ] **S14-053** The hosted `FOUNDER_SANDBOX=true` `POST /api/oubio/reset` endpoint keeps its existing behavior (wipe DynamoDB via `seedDatabase()`). It is exempt from the new session check because the owner needs to be able to reset the DynamoDB state even when no visitor session is active.

### Workspace Reset Demo button

- [ ] **S14-060** A new `ResetDemoButton` client component lives in `components/shell/ResetDemoButton.tsx`. It renders a real `<Button variant="ghost" size="sm">` whose label is `t("workspace.resetDemo")` (new key, value `"Reset demo"`). On click it:
  1. `await apiRequest("/api/oubio/session/reset", sessionResetResponseSchema, { method: "POST" })`.
  2. Dispatches `window.dispatchEvent(new CustomEvent("oubio:history-changed"))` and `markOubioCachesDirty()` from `lib/oubio-cache.ts`.
  3. Reloads the current route via `router.refresh()`.
- [ ] **S14-061** The button is rendered in the workspace `TopBar` (next to the existing `Open CRM` link in `components/shell/TopBar.tsx`) and in the CRM shell's footer area. Both placements are gated by a new env helper `isSessionIsolated()` that returns `true` when `FOUNDER_SANDBOX` is false (i.e. hosted demo mode). In `FOUNDER_SANDBOX=true` the button is hidden — the owner uses the `/api/oubio/reset` token-gated endpoint instead.
- [ ] **S14-062** The button is keyboard-operable, has a visible focus ring, and announces state via the shared live region if the request fails.

### Localization

- [ ] **S14-070** New keys added to `locales/en/navigation.json`: `startDemo`, `resumeDemo`, `startDemoFailed`.
- [ ] **S14-071** New keys added to `locales/en/demo.json`: `sessionIsolated`, `sessionResetSuccess`, `sessionResetFailed`, `sessionExpired`.
- [ ] **S14-072** New keys added to `locales/en/workspace.json`: `resetDemo`, `resetDemoConfirm`, `resetDemoSuccess`, `resetDemoFailed`.
- [ ] **S14-073** No key is added unless it is referenced by a real component or route handler in this sprint.

### Repository contract (must match current behavior exactly)

The contract documented in `lib/data-source/types.ts` (and implemented identically in both `DynamoDataSource` and `SessionDataSource`) for every method is:

```ts
interface AccountRepo {
  create(item: AccountItem): Promise<void>;
  getById(id: string): Promise<AccountItem | null>;
  findByName(name: string): Promise<AccountItem | null>;
  listAll(): Promise<AccountItem[]>;
  updateById(
    id: string,
    expectedVersion: number,
    updates: Partial<Omit<AccountItem, "PK" | "SK" | "entityType" | "id">>,
  ): Promise<AccountItem>;        // throws "Account not found" if missing
}

interface InvoiceRepo {
  create(item: InvoiceItem): Promise<void>;
  getById(id: string): Promise<InvoiceItem | null>;
  findByNumber(invoiceNumber: string): Promise<InvoiceItem | null>;
  listAll(): Promise<InvoiceItem[]>;
  listByAccount(accountId: string): Promise<InvoiceItem[]>;
  listByAccountWithOpenStatus(accountId: string): Promise<InvoiceItem[]>;
  listOutstanding(): Promise<InvoiceItem[]>;
  listRecent(limit: number): Promise<InvoiceItem[]>;
  updateById(
    id: string,
    expectedVersion: number,
    updates: Partial<Omit<InvoiceItem, "PK" | "SK" | "entityType" | "id">>,
  ): Promise<InvoiceItem>;        // throws "Invoice not found" if missing
  deleteById(id: string, expectedVersion: number): Promise<void>;
  highestInvoiceNumber(): Promise<string | null>;
}

interface ActionLogRepo {
  create(item: ActionLogItem): Promise<void>;
  getById(id: string): Promise<ActionLogItem | null>;
  findLastUndoable(filter?: { entityTypeValue?: EntityType; actionType?: ActionLogActionType }): Promise<ActionLogItem | null>;
  list(filter?: { status?: ActionLogStatus; take?: number }): Promise<ActionLogItem[]>;
  listByTarget(targetId: string): Promise<ActionLogItem[]>;        // used by undo-blocked + history detail; uses actionLogIdsByTarget index in memory, scans by GSI1SK prefix in dynamo
  countAll(): Promise<number>;
  updateById(id: string, updates: Partial<Omit<ActionLogItem, "PK" | "SK" | "entityType" | "id">>): Promise<void>;
  markReverted(id: string, revertedAt: Date): Promise<void>;
  markBlocked(id: string): Promise<void>;
  markExecuted(id: string, undoAvailable: boolean): Promise<void>;
}

interface PendingActionRepo {
  create(item: PendingActionItem): Promise<void>;
  getById(id: string): Promise<PendingActionItem | null>;
  listAll(): Promise<PendingActionItem[]>;
  countAll(): Promise<number>;
  updateStatus(
    id: string,
    status: PendingActionStatus,
    extra?: { executedAt?: Date },
  ): Promise<void>;
}

interface CounterRepo {
  getNext(): Promise<number>;     // monotonically increasing within the data source lifetime
  reset(): Promise<void>;
}
```

If you discover an existing repo method that is used by the codebase but not listed above, ADD it to the contract and implement it in BOTH sources. Do not silently leave a method on only one source. The grep `rg "invoices\.|accounts\.|actionLogs\.|pendingActions\.|counters\."` over `app/`, `lib/services/`, `lib/queries/`, and `lib/canvas/` is the authoritative call-site scan; every method hit must be in the contract.

---

## Implementation checklist (work in this order)

Every step is a commit. Each step ends with a `format:check` and `typecheck` run. Do not advance to the next step until the current one is green.

1. **Step 1 — `lib/session/types.ts` + `lib/session/seed.ts`** with pure types and the pure `buildSessionState` function. Write `tests/session-seed.test.ts` covering: (a) correct count of accounts/invoices, (b) every `accountIdByName` mapping is correct, (c) every `invoiceIdsByAccount` set is non-empty, (d) `createdAt < expiresAt`, (e) `id` is a valid UUID v4.
2. **Step 2 — `lib/session/store.ts`** with the `SessionStore` class and the periodic cleanup timer. Write `tests/session-store.test.ts` covering: create, get, evict, resetSession, evictIdle, size, and the globalThis HMR safety.
3. **Step 3 — `lib/data-source/types.ts`** with the full `DataSource` interface and the four repo contracts.
4. **Step 4 — `lib/data-source/dynamo-source.ts`** wrapping the existing repos. No behavior change. Run `npx vitest run tests` and `npx tsc --noEmit`. Both must remain green. This step is intentionally a no-op refactor; the goal is to prove the DynamoDB path is identical to today.
5. **Step 5 — `lib/data-source/session-source.ts`** implementing every method against `SessionState`. This is the largest file; split it across `lib/data-source/session-source/index.ts` (the class), `lib/data-source/session-source/accounts.ts`, `invoices.ts`, `action-logs.ts`, `pending-actions.ts`, `counters.ts` if any single file approaches 300 lines. Write `tests/session-source.test.ts` covering every method against a known fixture (the result of `buildSessionState`).
6. **Step 6 — `lib/data-source/context.ts` + `lib/data-source/index.ts`** with `AsyncLocalStorage` and the factory. Add `tests/data-source-context.test.ts` proving that a context set in one `runWithDataSource` call is visible inside the function and NOT visible in an awaited sibling.
7. **Step 7 — Cookie helpers (`lib/cookies/session.ts`)** with `getSessionIdFromRequest`, `setSessionCookie`, `clearSessionCookie`, `refreshSessionCookie`. Write `tests/session-cookie.test.ts` covering cookie attributes (HttpOnly, SameSite, Path, Max-Age derivation from `expiresAt`, Secure in production).
8. **Step 8 — Session lifecycle routes** (`app/api/oubio/session/start/route.ts`, `end/route.ts`, `reset/route.ts`, `route.ts` for GET). Each handler is a thin wrapper: parse empty body with Zod, call the store, set/clear the cookie, return the envelope.
9. **Step 9 — `withSession` helper (`lib/session/with-session.ts`) + `middleware.ts`.** The middleware does cookie presence checks only (Edge runtime). The `withSession` helper does the AsyncLocalStorage wrap. Add `tests/middleware-session.test.ts` and `tests/with-session.test.ts`.
10. **Step 10 — Refactor `lib/queries/*` to accept `DataSource` as the first parameter.** Keep the old function names. Run the full test suite after each file. Do NOT advance until tests are green.
11. **Step 11 — Refactor `lib/services/*` to accept `DataSource` as the first parameter.** Same discipline.
12. **Step 12 — Refactor `app/api/**/route.ts` to call `getDataSource()` (or use `withSession`) and pass the `DataSource` to the queries/services.** Run the full test suite after each file.
13. **Step 13 — Home page (`app/page.tsx`)** with the single CTA, the resume variant, the client component, and the new locale keys. Run `npx vitest run tests/api-routes.test.ts` to confirm no regression on the session-less server-rendered HTML.
14. **Step 14 — `ResetDemoButton` + TopBar/CRM integration.** New locale keys. Keyboard/focus verification. Run the relevant unit tests.
15. **Step 15 — Update `e2e/reset-demo.ts` to call `sessionStore.evictAll()`** (or the equivalent helper) at the start of each Playwright test, so the existing e2e tests (which target the shared DynamoDB table) still reset between runs. The shared DynamoDB table is still used by the e2e suite; the new session layer is exercised by its own e2e spec.
16. **Step 16 — Run every verification command in "Verification" below and capture the results in the implementation report.**

---

## Test plan

All new tests live next to the code they test. Use the existing `vitest` config and the existing `playwright.config.ts`. The DynamoDB-backed unit tests still call `seedDatabase()` once in `global-setup.ts`. The new session tests do NOT touch DynamoDB; they construct a `SessionState` in memory.

### Unit tests (Vitest)

- `tests/session-seed.test.ts` (Step 1)
  - builds the right number of accounts and invoices from the seed constants
  - every `accountIdByName` key matches the seed names
  - every `invoiceIdByNumber` is a valid `INV-2026-10xx` number
  - `createdAt < expiresAt` and the difference is exactly 30 minutes
  - `id` is a valid UUID v4 (regex `^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`)
- `tests/session-store.test.ts` (Step 2)
  - `create` returns a state with a non-empty `id`
  - `get` returns the same state for the same id
  - `evict` returns `true` once and `false` thereafter
  - `resetSession` keeps the id but replaces every map
  - `evictIdle(now)` evicts states whose `lastActivityAt` is older than `now - 30 minutes` and returns the evicted count
  - the globalThis persistence: the second `new SessionStore()` after a `globalThis` mutation returns the same Map
- `tests/session-source.test.ts` (Step 5)
  - `accounts.findByName("Acme Robotics")` returns the right account
  - `accounts.updateById` with the wrong `expectedVersion` throws "Account not found" or the equivalent version-mismatch error
  - `accounts.updateById` with the right `expectedVersion` bumps `version` and updates `updatedAt`
  - `invoices.create` rejects a duplicate `invoiceNumber` because `findByNumber` finds it
  - `invoices.updateById` updates `GSI1SK` and `GSI3SK` correctly
  - `invoices.deleteById` removes the item
  - `invoices.highestInvoiceNumber` returns the highest `INV-2026-10xx` after a fresh seed
  - `invoices.listOutstanding` returns only `Pending` and `Overdue` invoices
  - `actionLogs.create` + `findLastUndoable` returns the most recent `EXECUTED` with `undoAvailable: true`
  - `actionLogs.listByTarget("invoiceId")` returns logs in creation order
  - `pendingActions.updateStatus("id", "CONFIRMED")` flips the status and sets `executedAt` when provided
  - `counters.getNext` is monotonic across multiple calls and starts from a value derived from the highest existing invoice number
  - `wipe()` restores the original seed counts and resets the counter
- `tests/data-source-context.test.ts` (Step 6)
  - `getDataSource()` outside a `runWithDataSource` returns `dynamoDataSource`
  - inside a `runWithDataSource(ds, fn)`, `getDataSource()` returns `ds`
  - `await Promise.resolve()` does NOT leak the context out
  - two concurrent `runWithDataSource` calls see different sources
- `tests/session-cookie.test.ts` (Step 7)
  - `setSessionCookie` builds a string with `HttpOnly`, `SameSite=Lax`, `Path=/`, and `Max-Age=1800`
  - in `NODE_ENV=production` the string includes `Secure`
  - `refreshSessionCookie` derives `Max-Age` from `expiresAt - now`
  - `clearSessionCookie` produces `Max-Age=0`
- `tests/middleware-session.test.ts` (Step 9)
  - missing cookie + `/crm` -> redirect to `/`
  - missing cookie + `/api/oubio/run` -> 401 with the `NO_SESSION` error code
  - present cookie + missing session in store -> redirect to `/` and clear the cookie
  - present cookie + present session -> next() (no redirect)
- `tests/with-session.test.ts` (Step 9)
  - the wrapped handler runs inside a `runWithDataSource(SessionDataSource(state))` so a `getDataSource().accounts.findByName(...)` call inside the handler resolves against the session
  - a missing cookie short-circuits with 401/redirect without calling the handler
- `tests/queries-with-source.test.ts` (Step 10)
  - `listAccounts(ds)` and `listInvoices(ds)` return the same rows whether `ds` is a `SessionDataSource` or a `DynamoDataSource` against the seeded DynamoDB
  - `getDashboardMetrics(ds)` returns the same numbers
  - `listHistory(ds)` returns the same items
- `tests/services-with-source.test.ts` (Step 11)
  - `createInvoiceWithNumberRetry(ds, ...)` succeeds against both sources
  - the resulting invoice appears in `invoices.listAll()` of the same source
  - the corresponding `ActionLog` appears in `actionLogs.listByTarget` of the same source
  - `undoCreateInvoice(ds, ...)` removes the invoice and marks the log `REVERTED` in the same source
- `tests/session-api.test.ts` (Step 8)
  - `POST /api/oubio/session/start` returns a 200 with `data.sessionId` and sets `oubio_sid`
  - `GET /api/oubio/session` after start returns `data.active === true`
  - `POST /api/oubio/session/reset` after start returns 200 and the resulting `invoices.listAll()` matches the seed
  - `POST /api/oubio/session/end` after start returns 200, the cookie is cleared, and `GET /api/oubio/session` now returns `active === false`

### E2E tests (Playwright)

Create `e2e/sprint-14-session-isolation.spec.ts` with the following cases. Every test starts with `await page.context().clearCookies()` in the `beforeEach`. The existing `e2e/reset-demo.ts` continues to reset the shared DynamoDB table for the rest of the suite.

1. **Single CTA on `/`.** The home page renders exactly one enabled button whose accessible name is `Start Demo`. There is no `Overview` button and no `Workspace` link button.
2. **Start Demo creates a session and navigates to `/crm`.** Click `Start Demo`. The response sets an `oubio_sid` cookie. The page is now `/crm` and the dashboard metrics match the seed (8 accounts, 14 invoices, etc.).
3. **Per-session isolation across two browser contexts.** Open context A, start a demo, change `INV-2026-1047` status to `Paid` via the workspace command dock. Open context B, start a demo. The `INV-2026-1047` row in context B still reads `Pending`. Refresh context A; the `Paid` change persists.
4. **Reset demo wipes the in-session changes and keeps the session id.** In context A, after the change in case 3, click `Reset demo` in the workspace `TopBar`. The dashboard returns to the seed values. The `oubio_sid` cookie value did not change. The `Max-Age` was refreshed.
5. **End demo clears the cookie and redirects to `/`.** Click `End demo` (also in the `TopBar` — add the key in Step 14). The cookie is gone. The page is `/`. Clicking `Start Demo` again yields a new `sessionId` and a new `Max-Age`.
6. **Visiting `/crm` without a session redirects to `/`.** `await page.context().clearCookies()` then `await page.goto("/crm")`. The page is now `/` and the URL is `http://127.0.0.1:3100/`.
7. **Visiting `/api/oubio/dashboard` without a session returns 401.** Direct `fetch` to `/api/oubio/dashboard` with no cookie returns 401 with `error.code === "NO_SESSION"`.
8. **Workspace demo commands all work inside a session.** With an active session, the seven primary demo commands (pending count, overdue, comparison, create, mark paid, undo, delete) each produce the same surfaces documented in Sprint 13. This is a regression net; if any refactor broke the planner/composer wiring, this catches it.
9. **Hosted `Reset` button is hidden in non-sandbox mode.** With `FOUNDER_SANDBOX` not set, the workspace `TopBar` shows `Reset demo` but not a separate `Reset` (the owner-only sandbox reset). With `FOUNDER_SANDBOX=true` the inverse is true (the `Reset demo` button is hidden).

Add a regression test to the existing `e2e/smoke.spec.ts` that re-asserts the single-CTA shape (it currently asserts two CTAs — replace the relevant assertions with the new single-CTA expectations).

### Existing tests that must remain green

- Every test under `tests/` that was passing at the start of this sprint (the 490-test baseline) must still pass without code changes inside the test file beyond the import switch in `tests/test-data.ts`.
- Every test under `e2e/` (the current 68-test baseline) must still pass, with the small adjustments called out in the e2e reset helper (Step 15) and the smoke test update above.

---

## Verification (run all of these and capture the results)

```bash
npm run format:check
npm run lint
npm run typecheck
npm run test
npm run build
npm run demo:reset
npm run demo:verify
npm run sprint:01:verify
npm run test:e2e
```

- Every command must exit 0.
- `npm run test` must report at least 490 + 1 (the new test files in this sprint) passed.
- `npm run test:e2e` must report all 68 existing cases plus the 9 new cases in `e2e/sprint-14-session-isolation.spec.ts`.
- `npm run demo:verify` must continue to print `All verification checks passed.` with the same account/invoice counts (8 / 14).
- `npm run sprint:01:verify` must continue to print `Sprint 01 clean bootstrap and repeat-reset verification passed against oubio-demo.`
- A demo:verify run immediately followed by `npm run demo:reset && npm run demo:verify` must produce identical output (the `repeat-reset` assertion).
- No authored implementation file may exceed 300 lines. `npx eslint . --max-warnings 0` enforces this; do not disable the rule.
- No `any`, no `// @ts-ignore`, no `// FIXME`, no `// TODO`, no `console.log` left in the diff (a single `console.error` in the global error handler of `withSession` is fine).

If any of the above fails, the sprint is incomplete. Do not check the box off. Do not move to a new sprint.

---

## Non-negotiable rules (re-stated, do not violate)

1. Do not modify `lib/dynamo/repositories/*.ts`, `lib/dynamo/seed-data.ts`, or `lib/services/seed-service.ts`. They are the shared fixtures used by the verify scripts.
2. Do not weaken, skip, or `.skip()` any test, lint rule, typecheck option, or verification command to make a check pass.
3. Do not introduce `any`, `as any`, `// @ts-ignore`, `// @ts-expect-error`, `// @eslint-disable`, `eslint-disable-next-line`, `// FIXME`, `// TODO`, or hardcoded user-visible copy.
4. Do not use `Date.now()`, `new Date()` (other than via `getAppNow()`), or `Math.random()` (use `crypto.randomUUID()` for session ids).
5. Do not commit secrets. `PLANNER_API_KEY` and AWS credentials are read from env only.
6. Do not push to `main` directly. The implementation lands on a feature branch; Codex (the reviewer) merges.
7. Do not begin Sprint 15 or any other sprint. This sprint is the entire scope of this change.

## Final report (you must produce this at the end of the sprint)

```text
Sprint: 14
Requirement IDs completed: [list every S14-XXX you completed; missing IDs are listed under "Unchecked items"]
Files created: [list]
Files changed: [list]
Architecture decisions: [explain any choice the sprint did not pin down]
Commands run and results: [paste the output of every command in "Verification"]
Manual flows exercised: [list the e2e specs you ran by hand and their pass/fail]
Known limitations or unchecked items: [list every S14-XXX you did not finish, every test you could not make pass, and the exact reason]
```

If any `S14-XXX` checkbox is not checked, the sprint is incomplete. State this in the report explicitly.
