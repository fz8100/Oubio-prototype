# Oubio — Review Fixes (Round 2, for DeepSeek v4 Pro)

Follow-up to `DEEPSEEK_FIX_TASKS.md`. A code review of your Round-1 work found
**3 correctness/completeness defects** plus **test-quality gaps**. All three
defects passed your Round-1 tests **because the tests did not include the input
that breaks them**. This round fixes the defects AND the tests.

Read Section 0. Every reference number below has been verified against the live
seed data — trust them.

---

## 0. OPERATING RULES — READ AND OBEY

Same non-negotiable rules as Round 1, plus process fixes so this runs correctly
and faster.

1. **No deferral / no stubs.** No `TODO`, `FIXME`, "future work", placeholder
   returns, or `not implemented`. Every task is finished this pass.
2. **One task fully, then the next.** Complete a task's checklist + tests +
   acceptance before moving on.
3. **Definition of Done for EVERY task:**
   - Checklist implemented in code (not described).
   - Tests written **and passing**, and they include the **failing input**
     named in the task (the input that currently breaks / would break it).
   - `npm run typecheck` → 0 errors.
   - `npm run lint` → 0 warnings.
   - Affected test file(s) pass: `npx vitest run tests/<file>`.
   - Paste the command output for the affected file + typecheck + lint.
4. **Airtight assertions — MANDATORY.** Do **not** wrap correctness assertions
   in `if (block?.type === "data_table") { expect(...) }` or
   `if (envelope.ok) { expect(...) }`. Those skip silently when the condition is
   false and let bugs pass. Instead: assert the discriminant first, then assert
   unconditionally. Example:
   ```ts
   const table = doc.blocks.find((b) => b.type === "data_table");
   expect(table?.type).toBe("data_table");            // hard gate
   if (table?.type !== "data_table") throw new Error("no table"); // narrow
   expect(table.rows).toHaveLength(4);                 // unconditional
   ```
   Or use `assert(table?.type === "data_table")` from `node:assert` to narrow.
5. **Verification cadence (speed):** run only the **affected test file** per task
   (`npx vitest run tests/<file>`), not the whole suite. Run the FULL suite
   (`npm run test`) **once**, at the final gate. `typecheck`/`lint` are cheap —
   run them per task.
6. **Test files no longer have the 300-line limit** (ESLint now exempts
   `tests/**` and `**/*.test.ts`). Do NOT waste time compacting test files.
   Source files still cap at 300 lines — if a source file would exceed it,
   extract a small helper module rather than compacting into unreadable
   single-line blocks.
7. **Known-valid canvas fixtures:** `data_table` blocks require
   `emptyMessage` with **≥ 1 character** (Zod `z.string().min(1)`), and every
   `metric.value`/labels are non-empty strings. Never emit `""` for these.
8. **No scope changes / no unrelated refactors / do not weaken existing tests.**
9. **Report per task:** `Task Rn — DONE`, files changed, checklist ticked, tests
   added (names, incl. the failing-input case), pasted command output.

---

## 1. VERIFIED REFERENCE DATA (seed is source of truth)

Accounts (8): Active = **Acme Robotics, Northstar Labs, Nova Retail, Orbit
Foods, Summit Freight** (5). At Risk = **Harbor Health Systems** (1). Lead =
BrightBridge Studio, Peak Property Group (2).

Orbit Foods has **2 invoices, both Paid** (0 Pending, 0 Overdue) → the account
**exists** but has no unpaid invoices.

Pending invoices for **active** accounts = **4** invoices
(INV-2026-1042, 1044, 1047, 1052) totaling **$26,850** (Harbor's pending
INV-2026-1051 is excluded — Harbor is At Risk).

July-2026-due invoices = **10**: INV-2026-1042, 1043, 1044, 1046, 1047, 1048,
1049, 1051, 1053, 1054.

Overdue invoices due on/before 2026-07-10 = **3**: INV-2026-1043 (07-05),
INV-2026-1048 (07-08), INV-2026-1054 (07-01).

Relevant files: `lib/planner/compose-tools.ts`, `lib/services/compose.ts`,
`lib/services/bulk-write-intent.ts`, `lib/services/help-intent.ts`,
`app/api/oubio/run/route.ts`, and tests `tests/compose.test.ts`,
`tests/oubio-routes.test.ts`, `tests/bulk-write-intent.test.ts`,
`tests/help-intent.test.ts`.

---

## R1 — Fix `noMatchingAccounts` false positive (Correctness, from T12)

**Defect (confirmed):** In `lib/planner/compose-tools.ts`, `queryInvoices`
computes `noMatchingAccounts` as "the filtered invoice set is empty" rather than
"the requested account does not exist." So a legitimate query where an existing
account has zero matching invoices is wrongly reported as "record not found."

**Failing input (must be in a test):** `list_invoices` with
`{ statuses: ["Pending"], accountNames: ["Orbit Foods"] }` → currently
`noMatchingAccounts === true`. Orbit Foods **exists** (it just has no Pending
invoices), so this MUST be `false`.

**Root cause line:** `noMatchingAccounts = invoices.length === 0 && before > 0;`

**Fix approach:** Determine unknown accounts by checking the requested names
against the real accounts list, not against the invoice result.
- In `queryInvoices`, when `accountNames.length > 0`, load `listAccounts(ds, {})`,
  build a lowercased name set, and compute
  `unmatchedAccountNames = accountNames.filter(n => !known.has(n.toLowerCase()))`.
- `noMatchingAccounts = accountNames.length > 0 && unmatchedAccountNames.length === accountNames.length`
  (true only when **none** of the requested accounts exist).
- Return `unmatchedAccountNames` on `ToolRunResult` so the surface can name them.
- In `lib/services/compose.ts`, track `unmatchedAccountNames`; when
  `present(dataset:"invoices")` and `noMatchingAccounts` and the invoice set is
  empty, render `composeRecordNotFoundSurface(unmatchedAccountNames.join(", "))`
  (name the account, not the whole request string).

**Checklist:**
- [ ] Replace the emptiness-based `noMatchingAccounts` with the account-existence
      check in `queryInvoices`.
- [ ] Add `unmatchedAccountNames?: string[]` to `ToolRunResult`; return it from
      `list_invoices` and `summarize_invoices`.
- [ ] In `runComposePlanner`, capture unmatched names; pass them (joined) to
      `composeRecordNotFoundSurface` instead of the raw request.
- [ ] Do NOT set `noMatchingAccounts` sticky-true incorrectly: recompute per
      tool call; only the final relevant call matters.

**Unit tests (`tests/compose.test.ts`) — airtight:**
- [ ] `runReadTool("list_invoices", { accountNames: ["Wayne Enterprises"] })`
      → `noMatchingAccounts === true`, `unmatchedAccountNames` contains
      "Wayne Enterprises", `invoices.length === 0`.
- [ ] `runReadTool("list_invoices", { statuses: ["Pending"], accountNames: ["Orbit Foods"] })`
      → `noMatchingAccounts === false` (account exists), `invoices.length === 0`.
- [ ] `runReadTool("list_invoices", { accountNames: ["Orbit Foods"] })`
      → `noMatchingAccounts === false`, `invoices.length === 2` (both Paid).

**Acceptance:** existing-account-with-zero-matches never reports "not found";
only genuinely unknown account names do, and the surface names the account.

---

## R2 — Bulk-write detection is mis-placed and mostly ineffective (Completeness, from T10)

**Defect (confirmed by control-flow trace):** In `app/api/oubio/run/route.ts`
the `detectBulkWriteIntent` check runs **after** the agent-routing block and is
gated `plan.intent !== "QUERY_INVOICES"`. So:
- `mark all pending invoices as paid` classifies as `UNKNOWN` → the routing
  block returns the *unsupported* surface **before** the bulk check runs.
- A bulk phrasing classified as `invoice_list` is skipped by the
  `!== "QUERY_INVOICES"` guard → falls through to a read list.
The intended "bulk not supported" surface almost never appears. Also
`detectBulkWriteIntent` false-positives on single-invoice requests that contain
"all" (e.g. "update all the details for INV-2026-1043").

**Fix approach:**
1. In `lib/services/bulk-write-intent.ts`, make the detector ignore requests
   that name a specific invoice number (those are single/enumerated ops handled
   elsewhere):
   ```ts
   const BULK_QUANTIFIERS = /\b(all|every|each|bulk)\b/i;
   const WRITE_VERBS = /\b(mark|update|set|delete|change|remove|paid|void)\b/i;
   const INVOICE_NUMBER = /INV-\d{4}-\d+/i;
   export function detectBulkWriteIntent(normalized: string): boolean {
     if (INVOICE_NUMBER.test(normalized)) return false;
     return BULK_QUANTIFIERS.test(normalized) && WRITE_VERBS.test(normalized);
   }
   ```
2. In the run route, move the bulk-write check to run **immediately after
   `detectHelpIntent` and before `planRequest`**, and **remove** the
   `plan.intent !== "QUERY_INVOICES"` guard. (It is safe there because the
   detector requires a write verb, so pure reads like "show all invoices" are
   not affected.)

**Checklist:**
- [ ] Add the `INVOICE_NUMBER` early-return to `detectBulkWriteIntent`.
- [ ] Move the bulk-write branch to before `planRequest` in the run route;
      remove the `!== "QUERY_INVOICES"` guard; keep the same info surface copy.
- [ ] Confirm "show all invoices" still routes to a normal read (regression).

**Unit tests:**
- [ ] `tests/bulk-write-intent.test.ts` (airtight, direct):
  - `detectBulkWriteIntent("mark all pending invoices as paid")` → true.
  - `detectBulkWriteIntent("delete all overdue invoices")` → true.
  - `detectBulkWriteIntent("update all the details for INV-2026-1043")` → **false**
    (specific invoice).
  - `detectBulkWriteIntent("mark INV-2026-1043 and INV-2026-1048 as paid")` →
    **false** (enumerated → handled by batch-update path).
  - `detectBulkWriteIntent("show all invoices")` → false.
- [ ] `tests/oubio-routes.test.ts` (airtight route test — assert
      unconditionally): `mark all pending invoices as paid` →
      `envelope.ok === true`; the block explanation matches `/bulk/i`; and
      INV-2026-1042 status is still `Pending` (no mutation).

**Acceptance:** bulk-write phrasings without a specific invoice number always
return the bulk-not-supported surface; specific/enumerated writes and pure reads
are unaffected.

---

## R3 — Help-intent hijacks real commands (Correctness, from T11)

**Defect (confirmed):** `detectHelpIntent` uses `/^(hi|hey|hello|help|...)\b/`
which matches any command that merely **starts** with a greeting/help word.
Confirmed false positives → all currently return `true` and get sent to the
capabilities surface instead of running:
- `help me find overdue invoices`
- `hey show me pending invoices`
- `hi, what invoices are overdue`

**Fix approach:** Only treat as help when the message is a **standalone**
greeting/help phrase, or a greeting that contains **no domain/action keyword**.
```ts
const GREETING_ONLY =
  /^(hi|hey|hello|yo|greetings|help|what can (you|oubio) do|get(ting)? started|capabilities|options|menu)[\s!?.,]*$/i;
const GREETING_PREFIX = /^(hi|hey|hello|yo|greetings|help)\b/i;
const DOMAIN_KEYWORDS =
  /\b(invoice|invoices|account|accounts|overdue|pending|paid|draft|drafts|outstanding|show|list|find|mark|update|change|set|delete|create|compare|undo|balance|owe|owed|revenue|due)\b/i;
export function detectHelpIntent(normalized: string): boolean {
  const t = normalized.trim();
  if (GREETING_ONLY.test(t)) return true;
  if (GREETING_PREFIX.test(t) && !DOMAIN_KEYWORDS.test(t)) return true;
  return false;
}
```

**Checklist:**
- [ ] Replace `detectHelpIntent` with the standalone/keyword-aware version.

**Unit tests (`tests/help-intent.test.ts`) — must include the false-positive
inputs:**
- [ ] true: "hello", "hi there", "help", "what can you do", "get started".
- [ ] **false**: "help me find overdue invoices", "hey show me pending
      invoices", "hi, what invoices are overdue", "show overdue invoices",
      "invoices for Acme".

**Acceptance:** standalone greetings/help → capabilities surface; any message
containing a real query/command → proceeds to planning.

---

## R4 — Harden the Round-1 tests that hid the bugs (Test quality)

**Problem:** Round-1 tests used conditional assertions
(`if (table?.type === "data_table") { ... }`, `if (envelope.ok) { ... }`) so the
correctness checks were silently skipped. Fix the specific tests below to be
airtight per Rule 4. Do not delete coverage — strengthen it.

**Checklist:**
- [ ] `tests/compose.test.ts`: for the chained-compose, summary, rank, and
      T5 tests, replace every `if (table?.type === "data_table") { expect(...) }`
      with a hard `expect(table?.type).toBe("data_table")` gate followed by
      unconditional assertions (row counts, values).
- [ ] `tests/oubio-routes.test.ts`: for T8/T9/T10/T11 route tests, assert
      `envelope.ok === true` first (hard), then assert the surface fields
      unconditionally (status, title, block type, explanation).

**Acceptance:** every added/updated assertion runs unconditionally; a
regression in the surface would fail the test.

---

## R5 — Correct the date-filter test values (Accuracy)

**Problem:** Round-1 date tests were tolerant/loose and one referenced wrong
counts. Use the **verified** values:
- July-2026-due = **10** invoices: 1042, 1043, 1044, 1046, 1047, 1048, 1049,
  1051, 1053, 1054.
- Overdue with `dueTo:"2026-07-10"` = **3**: 1043, 1048, 1054.

**Checklist (`tests/compose.test.ts`):**
- [ ] `runReadTool("list_invoices", { dueFrom:"2026-07-01", dueTo:"2026-07-31" })`
      → `invoices.length === 10` and the sorted numbers equal the 10 above
      (use `toEqual`, not `arrayContaining`).
- [ ] `runReadTool("list_invoices", { statuses:["Overdue"], dueTo:"2026-07-10" })`
      → sorted numbers `=== ["INV-2026-1043","INV-2026-1048","INV-2026-1054"]`.

**Acceptance:** date-filter tests assert exact sets that match the seed.

---

## 2. FINAL GATE (after all of R1–R5)

- [ ] `npm run typecheck` → 0 errors.
- [ ] `npm run lint` → 0 warnings.
- [ ] `npm run test` → all pass (Round-1 was 600; new/changed tests included;
      **0 failures**). If a `TransactionConflict`/seed flake appears, re-run
      once — it is infra flakiness, not your change; confirm a clean pass.
- [ ] Paste the three command summaries.

Do not report complete until every box is checked and output pasted.
