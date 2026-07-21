# Sprint 14 — Implementation Checklist (companion to sprint-14-per-session-demo-isolation.md)

DeepSeek V4 Flash must follow this checklist in order. Every step ends with `format:check` and `typecheck` passing. Every step adds or changes files. Use `git status` after each step to confirm the diff matches the expected file list.

## Step 1 — Session types and seed builder

Files to create:

- `lib/session/types.ts`
  - Export `SessionState` (see sprint doc S14-030).
  - Export `SESSION_IDLE_MS = 30 * 60 * 1000`.
  - Export `SESSION_MAX_AGE_SECONDS = 30 * 60`.
  - Export `isSessionExpired(state: SessionState, now: Date): boolean`.
- `lib/session/seed.ts`
  - Export `buildSessionState(now?: Date): SessionState` (defaults `now` to `getAppNow()`).
  - Use `getAppNow()` from `@/lib/dates` for `createdAt` and `updatedAt` of every item.
  - Build the four indexes in O(n).
  - Use `crypto.randomUUID()` for the session id.
- `tests/session-seed.test.ts` (see test plan in main sprint doc)

Verify:

- `npx vitest run tests/session-seed.test.ts` — all pass
- `npx tsc --noEmit` — clean
- `npx prettier --write` on every new file, then `npm run format:check` — clean

## Step 2 — SessionStore

Files to create:

- `lib/session/store.ts`
  - Export `SessionStore` class.
  - Internal storage: `Map<string, SessionState>` on `globalThis.__oubioSessionStore__` (use a unique key to avoid collisions with other globals).
  - `create()`: build a new `SessionState` via `buildSessionState()`, store it, return it.
  - `get(id)`: return the state, do NOT bump `lastActivityAt`. The route handler does that.
  - `touch(id, now)`: update `lastActivityAt` and `expiresAt` for sliding expiration. Used by `withSession` on every request.
  - `resetSession(id)`: build a new `SessionState` with the SAME `id` (use the existing state id, not a fresh UUID). Replace all maps. Return the new state. Return `undefined` if the id is unknown.
  - `evict(id)`: remove and return whether anything was removed.
  - `evictIdle(now)`: iterate the Map, remove states where `isSessionExpired(state, now)`. Return the count.
  - `evictAll()`: clear the Map (used by Playwright `e2e/reset-demo.ts`).
  - `size()`: return the Map size.
  - Install a `setInterval` on the global instance on first construction. Interval: 60s. On each tick, call `evictIdle(new Date())`. Use `globalThis.__oubioSessionCleanupTimer__` to avoid duplicate timers across HMR.
  - Clear the interval on `process.on("beforeExit", ...)` only in non-test environments (use `process.env.NODE_ENV !== "test"`).

Files to modify:

- `lib/session/index.ts` (create)
  - Export `sessionStore = new SessionStore()`.
  - Re-export `getSession(id)`, `requireSession(id)`, `buildSessionState`.

Verify:

- `npx vitest run tests/session-store.test.ts` — all pass
- `npx tsc --noEmit` — clean
- `npx prettier --write` then `npm run format:check` — clean

## Step 3 — DataSource types

Files to create:

- `lib/data-source/types.ts`
  - Export `DataSource` interface.
  - Export the four repo interfaces exactly as in the sprint doc "Repository contract" section.
  - Add JSDoc on every method that documents the exact behavior (throws, return shape, edge cases).
  - Add `export type DataSourceName = "dynamo" | "session";`

Verify:

- `npx tsc --noEmit` — clean
- `npx prettier --write` then `npm run format:check` — clean

## Step 4 — DynamoDataSource

Files to create:

- `lib/data-source/dynamo-source.ts`
  - Export `DynamoDataSource` class with a constructor that takes the four repos as dependencies (default: the singletons from `@/lib/dynamo`).
  - Implement every method by delegating to the underlying repo.
  - `wipe()` calls `seedDatabase()` from `@/lib/services/seed-service`.
- `lib/data-source/dynamo-source.test.ts`
  - One trivial test that asserts `dynamoDataSource.source === "dynamo"` and that `dynamoDataSource.accounts.findByName("Acme Robotics")` returns the seeded account (against the real DynamoDB table, since this is the integration layer).

Verify:

- `npx vitest run tests/dynamo-source.test.ts` — passes
- `npm run test` — full suite green (no regression)
- `npx tsc --noEmit` — clean

## Step 5 — SessionDataSource

Files to create:

- `lib/data-source/session-source/index.ts`
  - Export `SessionDataSource` class. Constructor: `constructor(private state: SessionState)`.
  - `source` getter returns `"session"`.
  - `accounts`, `invoices`, `actionLogs`, `pendingActions`, `counters` getters return the corresponding in-memory repo classes.
  - `wipe()`: build a new `SessionState` via `buildSessionState()` but keep the same `id`, `createdAt`, `expiresAt`. Replace `this.state` in place. The indexes must be rebuilt from the new maps.
- `lib/data-source/session-source/accounts.ts`
  - `SessionAccountRepo` class with all `AccountRepo` methods.
  - `create(item)`: throw if `this.state.accounts.has(item.id)` (mirrors `putItemIfAbsent`); otherwise insert into map, set `accountIdByName`.
  - `getById(id)`: return `this.state.accounts.get(id) ?? null`.
  - `findByName(name)`: `const id = this.state.accountIdByName.get(name); return id ? this.state.accounts.get(id) ?? null : null;`
  - `listAll()`: return `Array.from(this.state.accounts.values())`. Sort by name for stable output.
  - `updateById(id, expectedVersion, updates)`: assert current version matches; build new item with updates and `version + 1`; rebuild `GSI1SK`, `accountIdByName`; throw "Account not found" if missing.
- `lib/data-source/session-source/invoices.ts`
  - `SessionInvoiceRepo` with all `InvoiceRepo` methods.
  - Implement `listByAccount`, `listByAccountWithOpenStatus`, `listOutstanding`, `listRecent`, `highestInvoiceNumber` using the in-memory index and the same filter logic the dynamo repo uses.
  - `highestInvoiceNumber` parses the trailing integer from each `INV-2026-10xx` and returns the max.
  - `updateById` recomputes `GSI1SK` and `GSI3SK` exactly as the dynamo repo does.
  - `deleteById` throws if version mismatches, otherwise removes from the map and from `invoiceIdsByAccount`, `invoiceIdByNumber`.
- `lib/data-source/session-source/action-logs.ts`
  - `SessionActionLogRepo` with all `ActionLogRepo` methods.
  - `listByTarget(targetId)`: read from `this.state.actionLogIdsByTarget` and return the items in order.
  - `markReverted` and `markBlocked` and `markExecuted` perform the same updates as the dynamo repo, no version check (mirrors the current behavior).
- `lib/data-source/session-source/pending-actions.ts`
  - `SessionPendingActionRepo` with the four methods.
- `lib/data-source/session-source/counters.ts`
  - `SessionCounterRepo` keeps a `nextValue: number` field.
  - `getNext()` returns `++nextValue` (start at `this.state.invoices.size` so the next invoice number follows the highest existing one).
  - `reset()` resets to `0`.
- `tests/session-source.test.ts` (see test plan in main sprint doc)

Verify:

- `npx vitest run tests/session-source.test.ts` — all pass
- `npm run test` — full suite still green
- `npx tsc --noEmit` — clean

## Step 6 — AsyncLocalStorage context

Files to create:

- `lib/data-source/context.ts`
  - `import { AsyncLocalStorage } from "node:async_hooks"`.
  - `const storage = new AsyncLocalStorage<DataSource>()`.
  - `export function runWithDataSource<T>(ds: DataSource, fn: () => Promise<T> | T): Promise<T> { return storage.run(ds, fn); }`
  - `export function getDataSource(): DataSource { return storage.getStore() ?? dynamoDataSource; }`
- `lib/data-source/index.ts`
  - Re-export `DataSource`, `dynamoDataSource`, `getDataSource`, `runWithDataSource`.
  - Re-export the four repo interfaces as types only.
- `tests/data-source-context.test.ts` (see test plan in main sprint doc)

Verify:

- `npx vitest run tests/data-source-context.test.ts` — all pass
- `npx tsc --noEmit` — clean

## Step 7 — Cookie helpers

Files to create:

- `lib/cookies/session.ts`
  - `export const SESSION_COOKIE_NAME = "oubio_sid"`.
  - `export function getSessionIdFromRequest(req: NextRequest): string | null` (read from `req.cookies.get(SESSION_COOKIE_NAME)?.value`).
  - `export function setSessionCookie(res: NextResponse, sessionId: string, expiresAt: Date): void` (sets the cookie with the attributes from S14-011).
  - `export function refreshSessionCookie(res: NextResponse, expiresAt: Date): void` (same as set but reads the existing value).
  - `export function clearSessionCookie(res: NextResponse): void`.
  - In `NODE_ENV === "production"`, add `Secure`.
- `tests/session-cookie.test.ts` (see test plan in main sprint doc)

Verify:

- `npx vitest run tests/session-cookie.test.ts` — all pass
- `npx tsc --noEmit` — clean

## Step 8 — Session lifecycle routes

Files to create:

- `app/api/oubio/session/start/route.ts`
  - `export async function POST(request: NextRequest): Promise<NextResponse>`
  - Parse empty body with Zod (`z.object({}).strict()`).
  - `const state = sessionStore.create();`
  - Build the response with the typed envelope. Set the cookie via `setSessionCookie`.
  - Return `{ ok: true, data: { sessionId: state.id, expiresAt: state.expiresAt } }`.
- `app/api/oubio/session/end/route.ts`
  - `POST`: read cookie, evict, clear cookie, return `{ ok: true }`. Idempotent.
- `app/api/oubio/session/reset/route.ts`
  - `POST`: read cookie, `sessionStore.resetSession(id)`, refresh cookie, return `{ ok: true, data: { sessionId, expiresAt } }`. 404 if the session is unknown.
- `app/api/oubio/session/route.ts` (GET)
  - Return `{ ok: true, data: { active: boolean, expiresAt?: string } }`.
- `app/api/oubio/session/start/schema.ts`, etc. — Zod schemas for request/response.

Files to modify:

- `lib/errors.ts` — add the `NO_SESSION` error code (HTTP 401) if it is not already present.

Verify:

- `npx vitest run tests/session-api.test.ts` — all pass
- `npx tsc --noEmit` — clean

## Step 9 — withSession and middleware

Files to create:

- `lib/session/with-session.ts`
  - Export `withSession<H extends RouteHandler>(handler: H): H` (typed against the Next.js App Router handler signatures).
  - In the wrapper:
    1. Read the session id from the cookie.
    2. If missing, return the appropriate redirect (for HTML) or 401 (for `/api/oubio/*`).
    3. `const state = sessionStore.get(id);` If missing, return redirect/401 and clear the cookie.
    4. `sessionStore.touch(id, new Date());`
    5. `return runWithDataSource(new SessionDataSource(state), () => handler(request, ctx));`
  - Add a `__test_only__` export of the same wrapper that allows injecting a `Date` provider, used by `tests/with-session.test.ts`.
- `middleware.ts` (at repo root)
  - Export `config = { matcher: ["/crm/:path*", "/workspace/:path*", "/api/oubio/:path*"] }`.
  - Export `middleware(request: NextRequest)`.
  - The middleware does NOT enter the AsyncLocalStorage context (Edge runtime constraint). It only checks the cookie and the session store via a small helper `getSessionFromEdge(request)` that imports only the cookie helpers and uses the same `globalThis` map.
  - If the cookie is missing, return a `NextResponse.redirect(new URL("/", request.url))` for HTML routes or a 401 JSON for `/api/oubio/*` (excluding the four session routes).
  - The list of exempt paths: `/api/oubio/session/start`, `/api/oubio/session/end`, `/api/oubio/session/reset`, `/api/oubio/session` (GET), and `/api/oubio/reset`.
- `tests/with-session.test.ts`, `tests/middleware-session.test.ts` (see test plan in main sprint doc)

Verify:

- `npx vitest run tests/with-session.test.ts tests/middleware-session.test.ts` — all pass
- `npx tsc --noEmit` — clean

## Step 10 — Refactor queries to accept a DataSource

Files to modify (each commit = one file):

- `lib/queries/accounts.ts`
  - `listAccounts(ds: DataSource, filter: AccountFilter = {})` — use `ds.accounts.listAll()` and the existing filter logic.
  - `getAccountById(ds, id)` — use `ds.accounts.getById(id)`.
  - `getAccountByName(ds, name)` — use `ds.accounts.findByName(name)`.
  - Keep the Zod filter schema and the `AccountRow` type as exports. Do not change the response shape.
- `lib/queries/invoices.ts`
  - `listInvoices(ds, filter = {})`
  - `getInvoiceById(ds, id)`
  - `getInvoiceByNumber(ds, number)`
  - Use `ds.invoices` and `ds.accounts` exclusively.
- `lib/queries/dashboard.ts`
  - `getDashboardMetrics(ds: DataSource)`. Use `ds.invoices.listAll`, `ds.accounts.listAll`, etc.
- `lib/queries/history.ts`
  - `listHistory(ds, options)`, `countHistory(ds)`, `getLastActionLogIdFor(ds, targetId)`. Use `ds.actionLogs`.

After each file:

- `npx vitest run tests` — must remain green
- `npx tsc --noEmit` — clean

End of step:

- `npx eslint . --max-warnings 0` — clean

## Step 11 — Refactor services to accept a DataSource

Files to modify (one commit per file; each ends with a green `vitest run` and `tsc --noEmit`):

- `lib/services/invoice-numbering.ts`
  - `getNextInvoiceNumber(ds: DataSource): Promise<string>` — use `ds.counters.getNext()`.
- `lib/services/invoice-create.ts`
  - `createInvoiceWithNumberRetry(ds, ...)` — all repo calls go through `ds`.
  - `createInvoice(ds, ...)` — same.
- `lib/services/invoice-update.ts`
  - `updateInvoiceWithLog(ds, ...)` — use `ds.invoices` and `ds.actionLogs`.
- `lib/services/delete-invoice.ts`
  - `deleteInvoiceWithLog(ds, ...)` — use `ds.invoices` and `ds.actionLogs`.
- `lib/services/delete-restore.ts`
  - `restoreDeletedInvoice(ds, ...)` — use `ds.invoices` and `ds.actionLogs`.
- `lib/services/invoice-undo.ts`
  - `undoInvoice(ds, ...)` — use `ds.invoices` and `ds.actionLogs`.
- `lib/services/invoice-undo-create.ts`
  - `undoInvoiceCreate(ds, ...)` — use `ds.invoices` and `ds.actionLogs`.
- `lib/services/invoice-undo-blocked.ts`
  - `markUndoBlocked(ds, ...)` — use `ds.actionLogs`.
- `lib/services/delete-run-handler.ts`
  - `handleDeleteInvoiceRun(ds, ...)` — forward `ds` to the service calls.
- `lib/services/undo-run-handler.ts`
  - `handleUndoRun(ds, ...)` — forward `ds` to the service calls.

After each file:

- `npx vitest run tests` — must remain green
- `npx tsc --noEmit` — clean

## Step 12 — Refactor API route handlers

For every file in `app/api/**/route.ts` (one commit per file):

- Remove `import { ... } from "@/lib/dynamo"`.
- Add `import { getDataSource } from "@/lib/data-source"`.
- For session-aware routes (everything under `/app/api/oubio/**` except the four session routes and the founder reset), wrap the exported handler with `withSession`.
- Inside the handler, call `getDataSource()` once and pass it to the queries/services.
- For `/app/api/accounts/**`, `/app/api/invoices/**`, `/app/api/dashboard/**` (if present): these are CRM-facing read-only routes. Wrap them with `withSession` so they also read from the session data.
- For `/app/api/oubio/reset/route.ts`: do NOT wrap with `withSession`. Keep it as-is (FOUNDER_SANDBOX gated). The middleware already exempts this path.

After each file:

- `npx vitest run tests/api-routes.test.ts tests/delete-routes.test.ts tests/invoice-create.test.ts tests/invoice-update.test.ts tests/invoice-undo.test.ts tests/invoice-undo-blocked.test.ts` — green
- `npx tsc --noEmit` — clean

## Step 13 — Home page

Files to modify:

- `app/page.tsx`
  - Become a server component. It reads the cookie via `next/headers` `cookies()`.
  - If the cookie is present and the session is in the store, render a "Resume demo" client button that navigates to `/crm`.
  - Otherwise render a "Start Demo" client button that POSTs to `/api/oubio/session/start` and navigates on success.
- `components/home/StartDemoButton.tsx` (new)
  - `"use client"`. Uses `useRouter` and `useState` for the loading state. Calls `apiRequest("/api/oubio/session/start", sessionStartResponseSchema, { method: "POST" })`. On success, `router.push("/crm")`. On error, show a small error surface.
- `components/home/ResumeDemoButton.tsx` (new)
  - `"use client"`. Uses `useRouter`. `router.push("/crm")` on click.
- `locales/en/navigation.json` — add `startDemo`, `resumeDemo`, `startDemoFailed`.
- `locales/en/demo.json` — add `sessionIsolated`.

Verify:

- `npx vitest run tests/api-routes.test.ts` — green
- `npx tsc --noEmit` — clean
- Manual: `npm run dev`, open `http://localhost:3000`, confirm single CTA.

## Step 14 — ResetDemoButton

Files to create:

- `components/shell/ResetDemoButton.tsx`
  - `"use client"`. Uses `useRouter`. On click, calls `/api/oubio/session/reset`. On success, dispatches `oubio:history-changed` and calls `markOubioCachesDirty()` then `router.refresh()`.
- `components/shell/EndDemoButton.tsx`
  - `"use client"`. Calls `/api/oubio/session/end`. On success, `router.push("/")`.

Files to modify:

- `components/shell/TopBar.tsx`
  - In the workspace variant, render `EndDemoButton` and `ResetDemoButton` next to the existing `Open CRM` link. The two new buttons are hidden when `isSessionIsolated()` returns `false` (i.e. `FOUNDER_SANDBOX=true`).
- `components/crm/AppShell.tsx` (or whichever layout hosts the CRM shell footer)
  - Render `ResetDemoButton` in the footer area. Hidden when `isSessionIsolated()` is `false`.
- `locales/en/workspace.json` — add `resetDemo`, `resetDemoConfirm`, `resetDemoSuccess`, `resetDemoFailed`.

Verify:

- `npx vitest run tests/api-routes.test.ts` — green
- `npx tsc --noEmit` — clean
- Manual: workspace `TopBar` shows the two buttons; CRM footer shows one.

## Step 15 — Update e2e reset helper

Files to modify:

- `e2e/reset-demo.ts`
  - In addition to `seedDatabase()`, call the new `sessionStore.evictAll()` helper so the Playwright suite starts every test with no in-memory sessions. This is the only e2e test change that touches the session layer.

Files to modify:

- `e2e/smoke.spec.ts`
  - Replace the two assertions for `Overview` (disabled) and `Oubio Workspace` (enabled) with a single assertion for the new `Start Demo` button.
- `e2e/sprint-14-session-isolation.spec.ts` (new) — see test plan in main sprint doc.

## Step 16 — Run full verification

Run every command in the "Verification" section of the main sprint doc. Capture the output. Produce the final implementation report. Do not commit if any check fails.

---

## What to do when something is unclear

1. Open the relevant existing repo file in `lib/dynamo/repositories/*.ts` and copy the exact behavior into the corresponding in-memory method. Do not invent.
2. If a method is not documented in the sprint's "Repository contract" but is called by an existing route, ADD it to the contract (both sources) and to this checklist.
3. If a test fails because of an unrelated test fixture change (e.g. the `testData` import shape), update the test file, not the production code. Cite the change in the final report.
4. If a verification command fails for an environmental reason (e.g. DynamoDB credentials missing), report it precisely in the final report and STOP. Do not paper over it.
