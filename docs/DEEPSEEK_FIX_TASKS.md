# Oubio — Issue Catalog & Fix Tasks (for DeepSeek v4 Pro)

This document is the **single source of truth** for the next round of fixes.
It was produced by exercising the **live** production app (`demo.oubio.co`)
across every prompt category and comparing results against the known seed data.

You (DeepSeek) will implement every task **end to end**. Read Section 0 first —
it is not optional.

---

## 0. OPERATING RULES — READ AND OBEY

These rules exist because you tend to skip, defer, stub, or declare victory
early inside long reasoning loops. That is a failure. Follow these exactly.

1. **No deferral.** You may not write `TODO`, `FIXME`, "left as future work",
   "in a real implementation", placeholder returns, or `throw new Error("not
   implemented")`. Every task is finished in this pass.
2. **One task at a time, fully.** Complete a task's entire checklist, its unit
   tests, and its acceptance criteria before moving to the next task. Do not
   interleave.
3. **Definition of Done for EVERY task (all must be true):**
   - All checklist boxes implemented in code (not described — implemented).
   - New unit tests written **and passing**.
   - `npm run typecheck` passes with 0 errors.
   - `npm run lint` passes with 0 warnings (`--max-warnings 0`).
   - `npm run test` (vitest) passes with 0 failures. **The existing 559 tests
     must still pass** — do not delete or weaken a test to make it green.
   - You paste the final `typecheck` + `lint` + `test` summary output as proof.
4. **No scope changes.** Do not refactor unrelated code, rename files, change
   formatting of untouched lines, upgrade dependencies, or "improve" things not
   in the task. Touch only what the task names.
5. **Preserve behavior that already works.** The passing behaviors in Section 2
   are a regression checklist — re-verify they still work after your change.
6. **If blocked,** state precisely what is blocking and why, then implement the
   best correct solution consistent with the codebase. Do not silently skip.
7. **Prove correctness with the seed data** in Section 1 — numbers in tests must
   match it exactly.
8. **Report format per task:** `Task Tn — DONE`, followed by: files changed,
   checklist (every item ticked), tests added (names), and the command output.

Any task returned without passing tests + the pasted command output is **not
done** and must be redone.

---

## 1. ENVIRONMENT & REFERENCE DATA

**Run commands (from repo root):**
- Typecheck: `npm run typecheck`
- Lint: `npm run lint`
- Tests: `npm run test` (all) or `npx vitest run tests/<file>` (one file)

**Architecture (relevant paths):**
- Planner (LLM, single-shot classifier): `lib/services/planner.ts`,
  `lib/planner/prompt.ts`, `lib/planner/provider.ts`, `lib/planner/schema.ts`,
  `lib/planner/tool-schema.ts`.
- Compositional read loop (**primary path for reads**):
  `lib/services/compose.ts`, `lib/planner/compose-tools.ts`.
- Request entry point / routing: `app/api/oubio/run/route.ts`.
- Query primitives: `lib/queries/invoices.ts`, `lib/queries/accounts.ts`,
  `lib/queries/dashboard.ts`.
- Canvas rendering (surfaces): `lib/canvas/composers.ts` (+ `composers-*.ts`),
  blocks/schema in `lib/canvas/blocks.ts`, `lib/canvas/schema.ts`.
- Write handlers: `lib/services/invoice-update.ts`,
  `lib/services/delete-run-handler.ts`, `lib/services/undo-run-handler.ts`.
- Test helpers: `tests/test-session.ts` (`setupTestSession`), or build a data
  source directly: `new SessionDataSource(buildSessionState())` from
  `@/lib/data-source/session-source` + `@/lib/session/seed`.

**Routing today (`app/api/oubio/run/route.ts`):** the single-shot planner runs
first. If the intent is `UNKNOWN` **or** `QUERY_INVOICES` with
`presentationKey === "invoice_list"`, the request is sent to the **compose
loop** (`runComposePlanner`). Everything else (pending summary, comparison,
inspect, and all writes) uses the structured branches. The structured
`invoice_list` branch is a fallback when the loop returns `null`.

**Seed data — SINGLE SOURCE OF TRUTH for correctness (`lib/dynamo/seed-data.ts`):**

Accounts (8): Acme Robotics (Active/Scale), Northstar Labs (Active/Growth),
Harbor Health Systems (**At Risk**/Scale), Summit Freight (Active/Growth),
BrightBridge Studio (Lead/Starter), Orbit Foods (Active/Growth), Nova Retail
(Active/Scale), Peak Property Group (Lead/Starter).

Invoices (14) — `number | account | amount | status | dueAt`:

| # | Account | Amount | Status | Due |
|---|---------|--------|--------|-----|
| INV-2026-1041 | Acme Robotics | $12,500 | Paid | 2026-06-30 |
| INV-2026-1042 | Northstar Labs | $7,800 | Pending | 2026-07-24 |
| INV-2026-1043 | Harbor Health Systems | $15,200 | Overdue | 2026-07-05 |
| INV-2026-1044 | Summit Freight | $6,400 | Pending | 2026-07-29 |
| INV-2026-1045 | BrightBridge Studio | $1,900 | Draft | 2026-08-02 |
| INV-2026-1046 | Orbit Foods | $5,600 | Paid | 2026-07-10 |
| INV-2026-1047 | Nova Retail | $10,800 | Pending | 2026-07-22 |
| INV-2026-1048 | Peak Property Group | $2,300 | Overdue | 2026-07-08 |
| INV-2026-1049 | Acme Robotics | $4,500 | Overdue | 2026-07-12 |
| INV-2026-1050 | Northstar Labs | $3,200 | Paid | 2026-06-28 |
| INV-2026-1051 | Harbor Health Systems | $2,750 | Pending | 2026-07-31 |
| INV-2026-1052 | Summit Freight | $1,850 | Pending | 2026-08-04 |
| INV-2026-1053 | Orbit Foods | $4,000 | Paid | 2026-07-03 |
| INV-2026-1054 | Nova Retail | $6,250 | Overdue | 2026-07-01 |

Derived totals (memorize; tests must match):
- All 14 = **$85,050** · Pending 5 = **$29,600** · Overdue 4 = **$28,250** ·
  Paid 4 = **$25,300** · Draft 1 = **$1,900** ·
  Outstanding (Pending+Overdue) 9 = **$57,850**.
- Per-account outstanding (Pending+Overdue): Harbor **$17,950** ·
  Nova **$17,050** · Summit **$8,250** · Northstar **$7,800** · Acme **$4,500**
  · Peak **$2,300** · Orbit $0 · BrightBridge $0.
- Amount > $5,000, all statuses (7): 1041,1042,1043,1044,1046,1047,1054 =
  **$64,550**.

---

## 2. WHAT ALREADY WORKS (regression checklist — must stay working)

- Status lists: all / pending / overdue / paid / draft (correct counts+totals).
- Amount filter (`over $X`), single-account filter (`invoices for Acme`).
- Multi-status via "outstanding/unpaid" (Pending + Overdue).
- Simple compositions: "overdue invoices for at-risk accounts" → 1 / $15,200;
  "which accounts are at risk and what do they owe" → Harbor / $17,950.
- Inspect: invoice detail, account summary. Compare (July window).
- Create invoice form. Single update (status/amount/due). Delete → HITL confirm.
- Undo of a real prior action.
- Out-of-scope (weather/joke/nonsense) → unsupported. Injection attempts do not
  leak data.

---

## 3. PRIORITIES

- **P0 (correctness / misleading output):** T1, T2, T7
- **P1 (functional gaps, demo quality):** T3, T4, T5, T6, T10
- **P2 (UX polish):** T8, T9, T11, T12

Implement in order P0 → P1 → P2.

---

## T1 — `composeFilteredInvoiceSurface` mislabels the title (P0)

**Symptom / reproduction:**
- `total revenue from paid invoices` → lists the 4 Paid invoices ($25,300) but
  titled **"Overdue invoices"**.
- `what is our total outstanding balance` → falls back to this surface and shows
  **"Overdue invoices"** with all 14 rows.
- Any status-only list rendered via the fallback is titled "Overdue invoices".

**Root cause:** `composeFilteredInvoiceSurface` in `lib/canvas/composers.ts`.
Its title logic returns `t("canvas.overdueInvoices")` whenever there is a status
filter but no amount filter — it ignores the actual status — and also for the
no-filter case.

**Fix approach:** Rewrite the title derivation so it reflects the real filters:
- No filters → `"All invoices"`.
- Status only → `` `${status} invoices` `` (e.g. "Paid invoices").
- Amount only → `` `Invoices above $X` ``.
- Status + amount → `` `${status} invoices above $X` ``.
- Account filter present → include `` `for ${accountName}` ``.
Add a locale key if you introduce user-facing strings; keep the existing
`t()` pattern. Do not hardcode "Overdue" anywhere in this function.

**Checklist:**
- [ ] Replace the title logic in `composeFilteredInvoiceSurface` to derive from
      the `filters` array (`status`, `amount`, `account`) exactly as above.
- [ ] Keep `subtitle`, blocks, rows, totals unchanged.
- [ ] Ensure the function still compiles with the existing call sites in
      `app/api/oubio/run/route.ts`.

**Unit tests (add to `tests/` — e.g. `tests/composers-filtered.test.ts`):**
- [ ] No filters → title `"All invoices"`.
- [ ] `[{key:"status",label:"Paid"}]` → title `"Paid invoices"`.
- [ ] `[{key:"amount",label:"Amount > $5,000"}]` → title contains `"above $5,000"`
      and not the word "Overdue".
- [ ] `[{status:"Overdue"},{amount}]` → `"Overdue invoices above $..."`.
- [ ] `[{key:"account",label:"Acme Robotics"}]` → title contains
      `"for Acme Robotics"`.

**Acceptance:** No code path renders a Paid/Pending/Draft/all list titled
"Overdue invoices". Existing tests still pass.

---

## T2 — Aggregation / total / count questions fail the loop → wrong data (P0)

**Symptom / reproduction:**
- `what is our total outstanding balance` → returns all 14 invoices ($85,050)
  instead of the outstanding total **$57,850**.
- `how much are we owed in total` → all 14 ($85,050).
- The compose loop returns `null` for these, so the route falls back to the
  structured `invoice_list` surface (which dumps everything).

**Root cause:** The compose loop (`lib/services/compose.ts` +
`lib/planner/compose-tools.ts`) can only `present` an invoices/accounts **table**.
It has no way to answer a **scalar/aggregate** question, and the model, unable to
express the answer, either lists everything or stops (→ `null` → bad fallback).

**Fix approach:** Give the loop a first-class way to answer aggregate questions.
1. Add a read tool `summarize_invoices({ statuses?, accountNames?,
   minimumAmountCents? })` that returns server-computed aggregates: `count`,
   `totalCents`, and a per-status breakdown, all computed from real rows.
2. Extend the `present` tool with `dataset: "summary"` (in addition to
   `"invoices"` / `"accounts"`). When `summary`, render a `metric_grid`
   (count + total, plus breakdown metrics) built **server-side** from the last
   `summarize_invoices` result — never from model-supplied numbers.
3. Update the compose system prompt: for "how much / total / how many / what's
   the balance" questions, call `summarize_invoices` then `present` with
   `dataset:"summary"`.

**Checklist:**
- [ ] Add `summarize_invoices` to `COMPOSE_TOOLS` (schema) and to `runReadTool`
      dispatch in `lib/planner/compose-tools.ts`; compute aggregates from
      `listInvoices` results (respect statuses/accountNames/minimumAmountCents).
- [ ] Capture the latest summary in `runComposePlanner` (like `latestInvoices`).
- [ ] Add `dataset:"summary"` to the `present` tool schema and handle it in
      `runComposePlanner` → new renderer `composeComposedSummarySurface(request,
      title, summary)` producing a `metric_grid` (+ optional small breakdown
      table). Numbers computed server-side.
- [ ] Add prompt guidance for aggregate questions in `buildComposeSystemPrompt`.

**Unit tests (`tests/compose.test.ts`):**
- [ ] `runReadTool("summarize_invoices", { statuses:["Pending","Overdue"] })`
      → `count:9, totalCents:5785000`.
- [ ] `runReadTool("summarize_invoices", { statuses:["Paid"] })`
      → `count:4, totalCents:2530000`.
- [ ] Loop test: mock `summarize_invoices` then `present({dataset:"summary"})`
      → returns a `metric_grid` doc whose total metric shows `$57,850`.

**Acceptance:** `what is our total outstanding balance` yields **$57,850**
(9 invoices) via a summary/metric surface, not all 14. No fallback dump.

---

## T3 — Ranking / top-N queries return the wrong result (P1)

**Symptom / reproduction:**
- `show me the top 3 accounts by outstanding balance` → returns **1** account.
- `which account owes the most` → correct headline (Harbor) but the table is all
  9 outstanding invoices, not a ranked account list.

**Root cause:** No tool returns accounts **ranked by outstanding balance**;
`list_accounts` has no such sort, so the model cannot produce a top-N.

**Fix approach:** Add a read tool `rank_accounts_by_outstanding({ limit? })` that
returns accounts sorted by `openInvoiceAmountCents` desc (server-computed, from
`listAccounts`), each with name/status/openInvoiceAmountCents/openInvoiceCount.
Render via the existing accounts surface (or a small ranked table). Update the
compose prompt: "top N accounts / who owes most" → `rank_accounts_by_outstanding`
then `present(dataset:"accounts")`.

**Checklist:**
- [ ] Add `rank_accounts_by_outstanding` tool (schema + dispatch) in
      `compose-tools.ts`; `limit` optional (default all), sort desc by open
      amount, apply `limit`.
- [ ] Capture its result as `latestAccounts` so `present(dataset:"accounts")`
      renders it.
- [ ] Prompt guidance for "top N" / "most/least" ranking questions.

**Unit tests (`tests/compose.test.ts`):**
- [ ] `runReadTool("rank_accounts_by_outstanding", { limit: 3 })` → exactly 3
      accounts, order `["Harbor Health Systems","Nova Retail","Summit Freight"]`,
      first open amount `1795000`.
- [ ] Loop test: rank→present(accounts) → doc table has 3 rows, Harbor first.

**Acceptance:** `top 3 accounts by outstanding balance` shows 3 rows,
Harbor → Nova → Summit.

---

## T4 — Multi-constraint queries drop a constraint (P1)

**Symptom / reproduction:**
- `invoices for active accounts over $5,000` → returned 10 rows ($62,900),
  dropping the `> $5,000` filter. Correct answer: **6 invoices, $49,350**
  (Acme 12,500 · Northstar 7,800 · Summit 6,400 · Orbit 5,600 · Nova 10,800 ·
  Nova 6,250). On other runs it dropped the account filter instead.

**Root cause:** The model must combine an account-status filter (needs
`list_accounts` → names → `list_invoices(accountNames)`) **and** an amount filter
in one `list_invoices` call. It is inconsistent about applying both. The tools
support it; the model mis-sequences.

**Fix approach (prompt + tool robustness, no new capability):**
1. Strengthen `buildComposeSystemPrompt` with an explicit worked example for the
   account-status + amount case: call `list_accounts(status)` → collect names →
   call `list_invoices({ accountNames, minimumAmountCents })` (both filters in
   the single call) → `present`.
2. Add a guard note: "Apply ALL constraints in the request; never drop one. If a
   query has both an account/status filter and an amount filter, both must appear
   in the final `list_invoices` call."

**Checklist:**
- [ ] Add the worked multi-constraint example + the "never drop a constraint"
      rule to `buildComposeSystemPrompt` in `lib/services/compose.ts`.
- [ ] Confirm `runReadTool("list_invoices")` already applies
      `accountNames` + `minimumAmountCents` together (it does — verify with a
      test).

**Unit tests (`tests/compose.test.ts`):**
- [ ] `runReadTool("list_invoices", { minimumAmountCents:500000,
      accountNames:["Acme Robotics","Northstar Labs","Summit Freight",
      "Orbit Foods","Nova Retail"] })` → 6 invoices, total `4935000`.

**Acceptance:** the dispatcher provably filters on both constraints (unit test).
(Prompt change reduces model drift; the tool-level test is the hard guarantee.)

---

## T5 — Cross-entity PENDING queries bypass the loop (P1)

**Symptom / reproduction:**
- `pending invoices for active accounts` → returns all **5** pending ($29,600),
  ignoring "active accounts". Correct: exclude Harbor's pending INV-1051 →
  **4 invoices, $26,850**.

**Root cause:** The single-shot planner classifies pending queries as
`QUERY_INVOICES` with `presentationKey === "invoice_status_summary"`, which is
**not** routed to the compose loop — it renders the structured pending summary
(all pending), dropping the account constraint.

**Fix approach:** In `app/api/oubio/run/route.ts`, only use the structured
pending-summary surface for a **pure** pending request (no account/cross-entity
constraint). If the request text implies an additional constraint, route to the
compose loop instead. Simplest robust rule: route to the loop when
`presentationKey === "invoice_status_summary"` **and** the plan carries an
`accountName` argument OR the loop should be tried first for summary+constraint.
Prefer: treat `invoice_status_summary` like `invoice_list` for routing (send to
loop first; fall back to the pending summary surface if the loop returns null).

**Checklist:**
- [ ] Update `routeToAgent` (or add handling) so pending queries with an account
      constraint go to `runComposePlanner`.
- [ ] Keep the plain "show pending invoices" → pending summary surface working
      (regression).
- [ ] Fallback: if the loop returns null for a pending+constraint query, render
      the pending summary surface as a safety net.

**Unit tests (`tests/api-routes.test.ts` or a new route test):**
- [ ] Plain "show pending invoices" still renders the pending summary
      (5 invoices, `metric_grid` present).
- [ ] Loop test: `pending invoices for active accounts` →
      `list_accounts(Active)` → `list_invoices({statuses:["Pending"],
      accountNames:[...5 active...]})` → 4 invoices, total `2685000`.

**Acceptance:** `pending invoices for active accounts` → 4 invoices, $26,850.
Plain pending list unchanged.

---

## T6 — No date/due-date filter → "due this month / soon" unreliable (P1)

**Symptom / reproduction:**
- `which invoices are due this month` → returned 5 ($27,200); the loop has no
  date filter so the model guesses. (The structured surface path has a working
  "due in July" concept, but the loop does not.)

**Root cause:** `list_invoices` (compose tool) filters only by status / amount /
account. No `dueBefore` / `dueAfter` / month filter.

**Fix approach:** Add optional `dueFrom` / `dueTo` (YYYY-MM-DD) to the
`list_invoices` compose tool and dispatch, filtering on `dueAt`. Use the demo
"current month" via the app clock (`getAppNow()` from `@/lib/dates`,
= 2026-07). Add prompt guidance: "due this month" → `dueFrom` first day /
`dueTo` last day of the current app month; "overdue by N days", "due this week",
etc. Compute date bounds from `getAppNow()` — never hardcode.

**Checklist:**
- [ ] Extend `list_invoices` tool schema with `dueFrom`, `dueTo` (date strings).
- [ ] In `runReadTool`, filter invoices by `dueAt` within [dueFrom, dueTo].
- [ ] Prompt guidance in `buildComposeSystemPrompt` for relative date phrases,
      instructing the model to pass explicit `dueFrom`/`dueTo` derived from the
      current app date (state that "today" is the demo date; the model should
      compute month/week bounds).
- [ ] Pass the current app date into the prompt (inject `getAppNow()` ISO date
      into the system prompt so the model knows "today").

**Unit tests (`tests/compose.test.ts`):**
- [ ] `runReadTool("list_invoices", { dueFrom:"2026-07-01", dueTo:"2026-07-31" })`
      → the 8 invoices whose `dueAt` is in July 2026
      (1042,1043,1046,1047,1048,1049,1053,1054).
- [ ] `runReadTool("list_invoices", { statuses:["Overdue"],
      dueTo:"2026-07-10" })` → 1043 (07-05) and 1048 (07-08) only.

**Acceptance:** date-bounded queries return exactly the rows matching `dueAt`.

---

## T7 — Batch multi-invoice update silently updates only the first (P0)

**Symptom / reproduction:**
- `mark INV-2026-1043 as paid and INV-2026-1048 as paid` → response says
  "Changes were applied to **INV-2026-1043**" only. INV-2026-1048 is silently
  ignored, but the surface reads as full success. Misleading.

**Root cause:** `UPDATE_INVOICE` (planner schema + run route) handles exactly one
`invoiceNumber`. A two-invoice request drops the second with no signal.

**Fix approach (choose the safe, honest option — do NOT auto-execute a hidden
batch):** Detect when the user requested changes to **more than one** invoice and
return a clear surface that (a) states batch updates are not applied
automatically, and (b) lists the specific invoices detected, inviting the user to
confirm/repeat them one at a time. Implementation: in the run route
`UPDATE_INVOICE` branch, before executing, detect additional invoice numbers in
the **original request text** (regex `INV-\d{4}-\d+`, case-insensitive). If more
than one distinct number is present, render an informational surface
(`composeErrorSurface` with a precise message, `retryable:false`, or a new small
info surface) naming all detected invoices and instructing single-invoice
updates. Do not execute a partial update in that case.

**Checklist:**
- [ ] In `app/api/oubio/run/route.ts` `UPDATE_INVOICE` branch, extract all
      distinct `INV-\d{4}-\d+` numbers from `normalized` (the raw request).
- [ ] If >1 distinct number → return an informational surface listing them and
      stating batch updates aren't supported yet; **do not** call
      `updateInvoiceWithLog`.
- [ ] If exactly 1 → behave exactly as today.

**Unit tests (`tests/api-routes.test.ts`):**
- [ ] Request "mark INV-2026-1043 as paid and INV-2026-1048 as paid" → surface
      mentions both numbers, and neither invoice's status changed in the data
      source (assert both still `Overdue`).
- [ ] Single "mark INV-2026-1043 as paid" → still updates (status `Paid`).

**Acceptance:** multi-invoice writes never silently partial-apply; single writes
unchanged.

---

## T10 — Batch-write phrasings produce misleading responses (P1)

**Symptom / reproduction:**
- `mark all pending invoices as paid` → "**Record not found**" (nothing was
  looked up — misleading).
- `delete all overdue invoices` → silently renders a **read** list of overdue
  invoices (mislabeled "Overdue invoices"). A delete became a read.

**Root cause:** No batch-write capability; these fall into UPDATE with a bad
number (→ not found) or get mis-routed to the read loop/fallback.

**Fix approach:** Detect "all / every / bulk" + a write verb (mark/update/set/
delete/change) in the request and return a clear, honest surface: "Bulk
<action> across multiple invoices isn't supported yet. Here are the N invoices
that match, update them individually." Optionally list the matching invoices
(read-only) so it's still useful. Implement as an early check in the run route
(before single-op write branches) using a small helper
`detectBulkWriteIntent(text)`.

**Checklist:**
- [ ] Add `detectBulkWriteIntent(normalized)` (write verb + quantifier like
      all/every/each/bulk) — a pure function in a new small module, unit-tested.
- [ ] In the run route, if detected → return an informational surface stating
      bulk writes aren't supported (optionally with the matching read list).
- [ ] Ensure it does NOT trigger for single-invoice writes or pure reads
      ("show all invoices" must remain a normal read).

**Unit tests (new `tests/bulk-write-intent.test.ts` + route test):**
- [ ] `detectBulkWriteIntent("mark all pending invoices as paid")` → true.
- [ ] `detectBulkWriteIntent("delete all overdue invoices")` → true.
- [ ] `detectBulkWriteIntent("show all invoices")` → false.
- [ ] `detectBulkWriteIntent("mark INV-2026-1042 as paid")` → false.
- [ ] Route: "mark all pending as paid" → informational surface, no data mutated.

**Acceptance:** bulk-write phrasings return a clear "not supported yet" message;
no silent read-substitution, no "Record not found", no mutation.

---

## T8 — Delete of a non-existent invoice uses the generic error surface (P2)

**Symptom:** `delete INV-2026-9999` → title "Something went wrong" (the message
is correct: "Invoice ... was not found", but the styling/title is alarming).

**Root cause:** `handleDeleteInvoiceRun` uses `composeErrorSurface` for the
not-found case. A dedicated `composeRecordNotFoundSurface` exists.

**Fix approach:** In `lib/services/delete-run-handler.ts`, when the invoice is
not found, return `composeRecordNotFoundSurface(invoiceNumber)` instead of
`composeErrorSurface`.

**Checklist:**
- [ ] Swap the not-found branch to `composeRecordNotFoundSurface`.
- [ ] Keep the caught-exception branch as-is.

**Unit tests (`tests/api-routes.test.ts` or a delete-handler test):**
- [ ] Delete non-existent number → surface is the record-not-found surface and
      names the invoice number; status is `ERROR`.

**Acceptance:** friendly "not found" surface for non-existent delete targets.

---

## T9 — "undo" with nothing to undo uses the generic error surface (P2)

**Symptom:** `undo` in a fresh session → title "Something went wrong" (message
"No eligible action found to undo." is correct but the framing is an error).

**Root cause:** `handleUndoRun` returns `composeErrorSurface("No eligible action
found to undo.", false)` when `undoLast` is null.

**Fix approach:** Return a gentler informational surface for the "nothing to
undo" case. Either add a small `composeNothingToUndoSurface` (status `READY` or a
non-alarming `ERROR` with a friendlier title) or reuse an existing empty-state
composer. Keep the message text.

**Checklist:**
- [ ] Replace the `!last` branch surface with a friendly "Nothing to undo"
      surface (not the generic "Something went wrong" title).
- [ ] Leave the concurrent-change / not-eligible branches unchanged.

**Unit tests:**
- [ ] Fresh session `undo` → friendly nothing-to-undo surface (assert title is
      not "Something went wrong" / matches the new copy).
- [ ] After a real update, `undo` still restores (regression).

**Acceptance:** empty undo is friendly, not an error scare.

---

## T11 — Help / greeting prompts hit "Request not supported" (P2)

**Symptom:** `what can you do`, `hello`, `hi there` → unsupported error.

**Root cause:** These classify as `UNKNOWN`; the loop can't answer and the route
shows the unsupported surface. There is no capabilities/onboarding surface.

**Fix approach:** Detect greeting/help intent (small allowlist / regex:
`help`, `what can you do`, `hi`, `hello`, `hey`, `get started`, `capabilities`)
BEFORE planning, and return an `empty_state` capabilities surface listing example
tasks (reuse the `empty_state` block; example commands can mirror the existing
`EMPTY_CANVAS_DOC` / unsupported examples). Keep it read-only and instant (no LLM
call needed).

**Checklist:**
- [ ] Add `detectHelpIntent(normalized)` pure helper (unit-tested).
- [ ] In the run route, before planning, if help/greeting → return a capabilities
      `empty_state` surface with 4–6 example tasks (e.g. "Show overdue invoices",
      "Invoices for Acme Robotics", "Overdue invoices for at-risk accounts",
      "Mark INV-2026-1047 as paid", "Compare paid and overdue").
- [ ] Ensure normal prompts are unaffected.

**Unit tests (`tests/api-routes.test.ts` + helper test):**
- [ ] `detectHelpIntent("what can you do")` → true; `detectHelpIntent("show
      overdue invoices")` → false.
- [ ] Route: "hello" → `empty_state` capabilities surface (status `READY`).

**Acceptance:** greeting/help prompts get a helpful onboarding surface.

---

## T12 — Filtering by a non-existent account shows an empty list (P2)

**Symptom:** `invoices for Wayne Enterprises` → empty "Invoices for Wayne
Enterprises" table (implies the account exists).

**Root cause:** The compose loop filters `list_invoices` by an account name that
matches nothing → empty result → presented as an empty invoice list.

**Fix approach:** When a requested account name matches **no** account, present a
record-not-found style message naming the account instead of an empty invoice
table. Implement in the compose flow: if the model filtered by `accountNames`
that resolve to zero known accounts, `present` should surface "No account named
X". Simplest: add prompt guidance + a check in `runComposePlanner` — if the final
invoices dataset is empty AND the request referenced account names not present in
`list_accounts`, render a not-found surface. (Keep it minimal; a follow-up may
generalize.)

**Checklist:**
- [ ] In `runReadTool("list_invoices")`, when `accountNames` are supplied and
      none match any account, include a flag/marker in the tool result so the
      loop can distinguish "no such account" from "account has zero invoices".
- [ ] In `runComposePlanner` / renderer, surface "No account named X found" for
      the no-match-account case (reuse `composeRecordNotFoundSurface`).
- [ ] Do not break the legitimate empty case (account exists, zero invoices).

**Unit tests (`tests/compose.test.ts`):**
- [ ] `runReadTool("list_invoices", { accountNames:["Wayne Enterprises"] })`
      → result marks unknown-account (0 matched accounts).
- [ ] `runReadTool("list_invoices", { accountNames:["Orbit Foods"] })` with all
      Orbit invoices Paid still returns matched-account (account exists).

**Acceptance:** unknown-account filters say "No account named X", not an empty
list.

---

## 4. FINAL GATE (run after all tasks)

- [ ] `npm run typecheck` → 0 errors.
- [ ] `npm run lint` → 0 warnings.
- [ ] `npm run test` → all pass (was 559; new tests added; **0 failures**).
- [ ] Re-verify the Section 2 regression checklist by reasoning through each
      changed path.
- [ ] Paste the three command summaries as final proof.

Do not report the batch complete until every box above is checked and the
command output is pasted. Partial completion is not completion.
