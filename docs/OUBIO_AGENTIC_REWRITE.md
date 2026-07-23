# Oubio — Agentic Rewrite Spec (for DeepSeek v4 Pro)

Rewrite Oubio's request pipeline so the LLM is a **true analyst agent**: it
reads, reasons over, and decides how to present data — choosing any UI it wants —
instead of the current `if/else` intent router. **Writes stay deterministic** and
flow through the existing backend services with human-in-the-loop (HITL) and
undo. The end result must feel genuinely agentic and must NOT be reproducible
with hardcoded conditional logic.

This is a large, phased rewrite. Implement phase by phase. Each phase is
independently shippable and independently tested.

---

## 0. OPERATING RULES — READ AND OBEY (non-negotiable)

1. **No deferral / no stubs.** Never write `TODO`, `FIXME`, "future work",
   placeholder returns, or `throw new Error("not implemented")`. Finish each
   task fully in this pass.
2. **One task fully, then the next.** Complete a task's checklist + tests +
   acceptance before moving on. Do not interleave tasks.
3. **THE TRUST INVARIANT (most important rule):** Every number, amount, count,
   status, and table row shown to the user MUST be computed by the **server**
   from the data source. The LLM chooses *which* data, *how to structure it*, and
   *what narrative to write* — it must NEVER supply a figure that is rendered as
   fact. Any task that lets the model's raw number reach the UI is wrong.
4. **Writes are deterministic and unchanged in semantics.** All mutations go
   through the existing services (`updateInvoiceWithLog`, `createInvoiceWithLog`,
   `prepareDeleteInvoice`/`executeDeleteInvoice`, the undo services). The agent
   may *propose* a write; the **server executes** it. Never let the model
   fabricate a write result, skip HITL for deletes, or bypass the ActionLog.
5. **Definition of Done (every task):**
   - Checklist implemented in code (not described).
   - Unit/integration tests written and passing, including the **adversarial /
     failing inputs** named in the task.
   - `npm run typecheck` → 0 errors. `npm run lint` → 0 warnings.
   - Affected test files pass (`npx vitest run tests/<file>`). Full suite once at
     the phase gate.
   - Paste the command output as proof.
6. **Airtight assertions.** Never wrap a correctness assertion in
   `if (cond) { expect(...) }` — it skips silently. Assert the discriminant
   first (hard), narrow, then assert unconditionally.
7. **Scope discipline.** Source files cap at 300 lines (extract helpers, don't
   compact into unreadable single-lines). Test files have no line cap. Do not
   refactor or reformat unrelated code.
8. **Preserve what works** (Section 3 regression list). Re-verify after each
   phase.
9. **Per-task report:** `Task <id> — DONE`, files changed, checklist ticked,
   tests added (names incl. adversarial cases), pasted command output.

---

## 1. GOAL & PRINCIPLES

**Reads (queries, questions, analysis):** a single agent loop receives the raw
user text, calls read tools to gather data, **reasons over it freely** (sort,
select, rank, compare, derive, summarize), and emits a canvas assembled from any
blocks it chooses (metrics, tables, charts, prose). The server verifies/computes
every figure.

**Writes (create/update/delete):** the agent proposes a structured write; the
**server executes** it through the existing deterministic services. Deletes go
through HITL confirmation. Every write is ActionLog-backed and undoable exactly
as today.

**Remove decision code:** delete the per-intent `if/else` router in the run
route and the deterministic parser as the "brain." The LLM is the only planner.
Keep the deterministic parser only if a test-only fallback is needed (see T5.4);
it must not be the runtime decision-maker.

**Success test:** prompts that no conditional logic could handle must work,
e.g. "show me the pending invoice with the highest amount", "which account
should I worry about and why", "compare Acme and Nova's outstanding balances",
"what changed the most this month", "mark the largest overdue invoice as paid".

---

## 2. CURRENT ARCHITECTURE (read these before coding)

- **Entry / router (REPLACE):** `app/api/oubio/run/route.ts` — currently a giant
  `if/else` over `plan.intent` + `presentationKey`, with the compose loop as a
  read fallback. This becomes a thin entry that delegates to the agent engine.
- **Planner (REPLACE as brain):** `lib/services/planner.ts`,
  `lib/planner/prompt.ts`, `lib/planner/provider.ts`, `lib/planner/schema.ts`,
  `lib/planner/tool-schema.ts`, `lib/services/compose.ts`,
  `lib/planner/compose-tools.ts`. The compose loop is the seed of the new engine;
  you will generalize it, not throw it away.
- **Deterministic parser (REMOVE from runtime):** `lib/demo-parser.ts` and
  `lib/demo-parser/*`.
- **KEEP — write services (do not change semantics):**
  `lib/services/invoice-update.ts` (`updateInvoiceWithLog`),
  `lib/services/invoice-create.ts` (`createInvoiceWithLog`),
  `lib/services/delete-invoice.ts` (+ `delete-invoice-prepare/execute`),
  `lib/services/invoice-undo*.ts`, `lib/services/delete-restore.ts`,
  `lib/services/undo-run-handler.ts`, `lib/services/delete-run-handler.ts`.
- **KEEP — data access:** `lib/data-source/*` (the `DataSource` interface:
  `accounts`, `invoices`, `actionLogs`, `pendingActions`, `counters`),
  `lib/queries/invoices.ts`, `lib/queries/accounts.ts`,
  `lib/queries/dashboard.ts`.
- **KEEP — rendering:** `lib/canvas/blocks.ts` (block schemas),
  `lib/canvas/schema.ts` (`canvasDocumentSchema`),
  `components/canvas/CanvasRenderer.tsx` (block → component dispatch), and the
  `*Surface.tsx` components. Interactive blocks (`form`, `delete_confirmation`,
  `change_receipt`, `undo_receipt`) are wired to the workspace page callbacks —
  keep those contracts.
- **KEEP — HITL/confirm:** `app/api/oubio/confirm/[pendingActionId]/route.ts`,
  `app/api/oubio/pending/[pendingActionId]/route.ts`, and the workspace
  `use-workspace-actions` hook. Delete confirmation is unchanged.
- **Frontend contract (unchanged):** the workspace posts `{ request: string }`
  to `/api/oubio/run` and renders the returned `CanvasDocument`. Your rewrite
  must keep this request/response contract (a valid `CanvasDocument` out).

**Available UI blocks the agent may compose** (from `lib/canvas/blocks.ts`):
`metric_grid`, `data_table`, `chart` (donut/bar/line), `form`, `change_receipt`,
`delete_confirmation`, `manual_review`, `undo_receipt`, `delete_receipt`,
`empty_state`, `error`. **Add a `text` block (Phase 3)** for narrative.

---

## 3. REGRESSION LIST (must still work after every phase)

- Status lists (all/pending/overdue/paid/draft) with correct counts+totals.
- Amount/account/multi-status filters; simple and cross-entity compositions.
- Inspect invoice / account. Compare paid vs overdue. Pending overview.
- Create invoice (form → create). Single update (status/amount/due). Delete →
  **HITL confirmation** → execute. Undo of update/create/delete.
- Out-of-scope prompts handled gracefully; injection attempts leak nothing.

---

## 4. VERIFIED REFERENCE DATA (seed = source of truth, `lib/dynamo/seed-data.ts`)

14 invoices; totals: **All=$85,050 · Pending 5=$29,600 · Overdue 4=$28,250 ·
Paid 4=$25,300 · Draft 1=$1,900 · Outstanding(P+O) 9=$57,850.**
- Highest **pending** invoice: **INV-2026-1047 (Nova Retail, $10,800)**.
- Highest **overdue** invoice: **INV-2026-1043 (Harbor Health Systems, $15,200)**.
- Per-account outstanding (P+O): Harbor **$17,950** > Nova **$17,050** > Summit
  **$8,250** > Northstar **$7,800** > Acme **$4,500** > Peak **$2,300** >
  Orbit $0, BrightBridge $0.
- Active accounts (5): Acme, Northstar, Nova, Orbit, Summit. At Risk (1): Harbor.
  Lead (2): BrightBridge, Peak.
- July-2026-due invoices (10): 1042, 1043, 1044, 1046, 1047, 1048, 1049, 1051,
  1053, 1054.

**Rule:** any numeric expectation in your tests must match this table exactly.
Before writing a test with a computed value, verify it (a quick `tsx` scratch
script against `new SessionDataSource(buildSessionState())` is fine — delete it
after).

---

## 5. THE NEW ARCHITECTURE (what you build)

### 5.1 The agent engine (`lib/agent/`)
A bounded tool-use loop (generalize `lib/services/compose.ts`). Per request:
1. System prompt: role = "Oubio analyst"; describe the tools; state the trust
   invariant ("never state a number you didn't get from a tool; to display data,
   use the `render` tool — the server computes the figures"); inject the current
   app date (`getAppNow()`).
2. Loop (cap ~8 steps, 15s/call): the model calls read/aggregate tools, observes
   JSON results, may chain, then calls exactly one terminal tool:
   `render` (present findings) OR a write-proposal tool.
3. On `render` → build + verify the CanvasDocument (5.3). On a write proposal →
   execute deterministically (5.4). On step-cap/failure → a graceful error
   surface (never a silent wrong answer).

### 5.2 Read + aggregate tools (server-executed, return REAL data)
Implement in `lib/agent/tools.ts`, backed by `lib/queries/*` and `DataSource`:
- `query_invoices({ statuses?, accountNames?, minimumAmountCents?,
  maximumAmountCents?, dueFrom?, dueTo?, issuedFrom?, issuedTo?,
  sortBy?: "amount"|"dueAt"|"issuedAt"|"invoiceNumber", sortDir?: "asc"|"desc",
  limit? })` → ordered rows (invoiceNumber, accountName, amountCents, status,
  dueAt, issuedAt).
- `query_accounts({ status?, search?, sortBy?: "name"|"openAmount"|"mrr",
  sortDir?, limit? })` → rows (name, status, ownerName, plan, mrrCents,
  openInvoiceCount, openInvoiceAmountCents).
- `aggregate_invoices({ groupBy?: "status"|"account"|"none",
  metric: "count"|"sum"|"avg"|"min"|"max", field?: "amountCents",
  filter?: <same filter fields as query_invoices> })` → server-computed
  aggregates (per group when grouped).
- `get_invoice({ invoiceNumber })`, `get_account({ name })` → full detail.
- `get_dashboard_metrics()` → existing metrics.
Every tool result is compact JSON. The engine also caches, per request, the
materialized entities it returned (by invoiceNumber / account name) so `render`
can reference them.

### 5.3 The `render` tool + server verification (the heart of the rewrite)
The model calls `render` with a **structure**, not raw numbers. The server
computes all values and materializes all rows from the data source, then
validates against `canvasDocumentSchema`.

`render({ title, narrative?, blocks: RenderBlock[] })`, where each `RenderBlock`
is one of:
- `{ kind: "metrics", items: [{ label, source }] }` — `source` is
  `{ agg: "count"|"sum"|"avg"|"min"|"max", field?: "amountCents",
  filter?: <invoice filter> }` **or** `{ invoiceNumber, field }` **or**
  `{ accountName, field }`. Server computes each value → `metric_grid` block.
- `{ kind: "table", entity: "invoice"|"account", keys: string[], columns: [...] }`
  — `keys` = ordered invoiceNumbers or account names the model selected. Server
  **re-reads each entity from the data source** and builds the rows (values are
  server truth) → `data_table` block. Unknown keys → server drops them and notes
  it.
- `{ kind: "chart", chartType, categories: [...], series: [{ label, source }] }`
  — server computes each data point from aggregates → `chart` block.
- `{ kind: "note", text }` — model prose → `text` block (Phase 3).
Server assembles the final `CanvasDocument` (status `READY`), computing every
figure. **The model supplies structure, selection, order, labels, and prose
only.** If the model tries to pass a literal metric value, ignore it and compute.

### 5.4 Write proposals → deterministic execution
Write tools return control to the server, which calls the existing services:
- `propose_update_invoice({ invoiceNumber, changes:{status?,amountCents?,
  dueAt?,description?}, humanCommand })` → server calls
  `updateInvoiceWithLog(ds, { command: humanCommand, invoiceNumber, changes })`
  → render `change_receipt` from the **service result** (undo available). Errors
  (`InvoiceNotFoundError`, `InvoiceUpdateConflictError`, `InvoiceNoChangeError`)
  → the corresponding existing surfaces.
- `propose_create_invoice({ accountName, amountCents, status, issuedAt, dueAt,
  description, humanCommand })` → resolve accountName→id via `get_account`;
  if ambiguous/missing, render the create **form** prefilled (existing
  `composeInvoiceCreateFormSurface`) instead of executing; else
  `createInvoiceWithLog(...)` → `change_receipt`.
- `propose_delete_invoice({ invoiceNumber })` → `handleDeleteInvoiceRun`
  (existing) → **`delete_confirmation` (HITL)**. Execution stays on the confirm
  route — unchanged.
- Bulk writes (all/every/each + write verb, no specific invoice) → the existing
  "bulk not supported" surface. Multi-invoice enumerated writes → the existing
  batch-not-supported surface.
The agent may READ then propose a single write in one turn (e.g. "mark the
largest pending invoice as paid" → `query_invoices(sort/limit 1)` →
`propose_update_invoice`). Writes remain one invoice per turn.

---

## PHASE 1 — Agent engine + verified read/render (no legacy removal yet)

Goal: a working agent that answers any read/analysis query with server-verified
output, running **alongside** the current route (behind an internal function you
can unit-test) before you rewire `/run` in Phase 5.

### T1.1 — Read + aggregate tools
- [ ] Create `lib/agent/tools.ts` with `query_invoices`, `query_accounts`,
      `aggregate_invoices`, `get_invoice`, `get_account`, `get_dashboard_metrics`
      as described in 5.2, backed by `lib/queries/*`. All filters/sorts/limits
      applied server-side.
- [ ] Define the OpenAI-style tool schemas for them.
- **Tests (`tests/agent-tools.test.ts`, airtight):**
  - `query_invoices({statuses:["Pending"], sortBy:"amount", sortDir:"desc", limit:1})`
    → exactly `["INV-2026-1047"]`, amount `1080000`.
  - `aggregate_invoices({metric:"sum", filter:{statuses:["Pending","Overdue"]}})`
    → `5785000`. `aggregate_invoices({groupBy:"status", metric:"count"})` →
    Pending 5, Overdue 4, Paid 4, Draft 1.
  - `query_accounts({sortBy:"openAmount", sortDir:"desc", limit:1})` → Harbor,
    `1795000`.

### T1.2 — The render tool + verification
- [ ] Create `lib/agent/render.ts`: `buildVerifiedDocument(ds, request, spec)`
      implementing 5.3 — computes every metric/chart value and materializes every
      table row from `ds`; returns a schema-valid `CanvasDocument`. Model-supplied
      numbers are ignored.
- **Tests (`tests/agent-render.test.ts`, airtight):**
  - metrics source `{agg:"max", field:"amountCents", filter:{statuses:["Pending"]}}`
    → metric value renders `$10,800` (server-computed), regardless of any value
    the spec tries to pass.
  - table `{entity:"invoice", keys:["INV-2026-1047"], columns:[...]}` → 1 row with
    amount `1080000`, status `Pending`, account `Nova Retail` read from `ds`.
  - unknown key `["INV-2026-9999"]` → dropped; document still valid.

### T1.3 — The agent loop
- [ ] Create `lib/agent/engine.ts`: `runAgent(request, ds, opts)` — the bounded
      loop (5.1) using the DeepSeek provider config (reuse `PLANNER_*` from
      `lib/planner/config.ts` and `PLANNER_API_KEY` via the existing inlined
      accessor). Read tools + `render` only for now (writes in Phase 4).
- [ ] Graceful failure: step-cap/timeout/no-key → return a friendly error
      surface (not null-that-dumps-everything).
- **Tests (`tests/agent-engine.test.ts`, mocked fetch, airtight):**
  - highest-pending flow: mock `query_invoices(...limit 1)` → `render` → assert
    the doc shows exactly INV-2026-1047 and `$10,800`.
  - aggregate flow: mock `aggregate_invoices` → `render(metrics)` → `$57,850`.

**Phase 1 gate:** `typecheck`, `lint`, `npm run test` all green; paste output.

---

## PHASE 2 — Analysis power (superlatives, ranking, grouping, dates)

Goal: the agent reliably answers reasoning queries. Mostly prompt + a couple of
tool guarantees (the tools already support it; make the model use them).

### T2.1 — System prompt for analysis
- [ ] In `lib/agent/engine.ts` system prompt, add explicit guidance + worked
      examples: superlatives → `query_invoices(sortBy,sortDir,limit:1)`;
      "top N" → `limit:N`; "who owes most" → `query_accounts(sortBy:"openAmount")`
      or `aggregate_invoices(groupBy:"account")`; "total/how much/how many" →
      `aggregate_invoices`; relative dates → compute `dueFrom/dueTo` from the
      injected current date; "compare X and Y" → gather both then render a
      comparison (metrics/chart). Reinforce the trust invariant.
### T2.2 — Live evaluation harness (LLM behavior is non-deterministic)
- [ ] Create `scripts/agent-eval.ts` (kept, documented): runs `runAgent` against
      the real model with a seeded `SessionDataSource` for a checklist of prompts
      and prints title + the rendered figures. Not a unit test (needs the API
      key); it is the manual acceptance tool for Phase 2. Include at least:
      "show me the pending invoice with highest amount" (→ INV-2026-1047 /
      $10,800), "top 3 accounts by outstanding balance" (→ Harbor, Nova, Summit),
      "how much are we owed" (→ $57,850), "which invoices are due this month"
      (→ 10), "compare Acme and Northstar outstanding".
- **Unit tests:** engine tests with mocked tool sequences for each pattern
  (superlative, top-N, aggregate, date, compare) asserting the rendered output.

**Phase 2 gate:** unit suite green; run `agent-eval.ts` and paste the results;
every listed prompt must produce the correct verified figure.

---

## PHASE 3 — Generative UI (free presentation)

### T3.1 — `text` block
- [ ] Add a `text` block to `lib/canvas/blocks.ts`
      (`{ type:"text", id, title?, body: string, tone?: "neutral"|"positive"|"warning"|"danger" }`),
      export in the union + `CANVAS_BLOCK_TYPES`, add to `getCanvasBlockType`.
- [ ] Create `components/canvas/TextSurface.tsx` and wire it into
      `CanvasRenderer` (`case "text"`). Render `body` as safe text (no raw HTML).
- [ ] Support it in `render` (`kind:"note"` → `text` block).
- **Tests:** `tests/canvas-text-block.test.ts` — schema accepts a valid text
  block; `getCanvasBlockType` returns "text"; a doc with a text block passes
  `canvasDocumentSchema`.

### T3.2 — Free block composition + charts
- [ ] Ensure `render` can emit any mix/order of `metrics`, `table`, `chart`,
      `note` blocks in one document, and that the agent is told it may combine
      them (e.g. a metric summary + a chart + a table + a note).
- **Tests:** engine test where the mocked `render` spec mixes metrics + chart +
  table + note → a valid multi-block document with server-computed values.

**Phase 3 gate:** suite green; a `render` with all four block kinds validates.

---

## PHASE 4 — Writes through the agent (deterministic execution + HITL)

### T4.1 — Write-proposal tools
- [ ] Add `propose_update_invoice`, `propose_create_invoice`,
      `propose_delete_invoice` to the tool set. In `runAgent`, when the model
      calls one, STOP the loop and execute per 5.4 via the existing services.
      Never fabricate results; render from the service output.
- [ ] Keep bulk-write and multi-invoice-enumerated guards → existing surfaces.
- **Tests (`tests/agent-writes.test.ts`, airtight, real `SessionDataSource`):**
  - mock engine: `propose_update_invoice({invoiceNumber:"INV-2026-1042",
    changes:{status:"Paid"}, humanCommand})` → invoice status becomes `Paid` in
    `ds`; a `change_receipt` doc with undo is returned.
  - `propose_delete_invoice({invoiceNumber:"INV-2026-1052"})` → returns a
    `delete_confirmation` (AWAITING_CONFIRMATION); the invoice is **NOT** deleted
    yet (assert it still exists).
  - read-then-write: mock `query_invoices(pending, sort desc, limit 1)` then
    `propose_update_invoice` on the returned number → INV-2026-1047 becomes Paid.
  - not-found / conflict / no-change → the existing error surfaces.

### T4.2 — Confirm flow intact
- [ ] Verify the delete `pendingActionId` produced by the agent works with the
      unchanged confirm route → `executeDeleteInvoice`. Add/keep an integration
      test that confirms an agent-proposed delete then executes and is undoable.

**Phase 4 gate:** suite green; writes mutate only via services; HITL + undo
verified.

---

## PHASE 5 — Remove legacy decision code + wire `/run` to the agent

### T5.1 — Rewire the route
- [ ] Rewrite `app/api/oubio/run/route.ts` to: parse body → (help/greeting and
      bulk-write guards may remain as cheap pre-checks) → `runAgent(normalized,
      ds)` → return its `CanvasDocument`. Remove the entire per-intent `if/else`.
### T5.2 — Delete the read composers that encoded decisions
- [ ] Remove now-unused per-intent read composers/branches
      (`composePendingInvoiceSurface`, `composeFilteredInvoiceSurface`,
      `composeInvoiceComparisonSurface`, inspect surfaces) **only after** the
      agent reproduces them generically. Keep write/receipt/confirmation/error
      composers. Delete dead exports; fix imports.
### T5.3 — Remove the single-shot planner + deterministic parser as the brain
- [ ] Remove `lib/services/planner.ts`, `lib/planner/prompt.ts`,
      `lib/planner/provider.ts`, `lib/planner/schema.ts`,
      `lib/planner/tool-schema.ts`, `lib/services/compose.ts`,
      `lib/planner/compose-tools.ts` **once** the agent engine supersedes them.
      Remove `lib/demo-parser*` from the runtime path.
### T5.4 — Test strategy without the deterministic parser
- [ ] Route/integration tests must exercise the agent with a **mocked model**
      (inject `fetchImplementation`/an engine seam), not a live LLM. Update
      `tests/oubio-routes.test.ts` and any test that relied on
      `parseDemoCommand` to drive the agent via mocked tool sequences instead.
      Do NOT reintroduce deterministic parsing to make tests pass.

**Phase 5 gate:** the `if/else` router is gone; `/run` is agent-only; full suite
green; no dead code; paste `typecheck`+`lint`+`test`.

---

## PHASE 6 — Hardening & acceptance

### T6.1 — Adversarial + trust tests
- [ ] Tests that a crafted `render` spec cannot inject a false number (server
      recomputes), cannot render a non-existent invoice as real, and cannot
      execute a write (writes only via propose tools → services).
- [ ] Out-of-scope prompt → graceful `text`/empty surface (not a crash).
### T6.2 — Regression sweep
- [ ] Re-verify the Section 3 list via engine tests (mocked tool sequences) and
      the `agent-eval.ts` prompt checklist against the live model.
### T6.3 — Flaky-seed fix (unblock CI reliability)
- [ ] Make `seedDatabase`/test setup resilient to concurrent
      `TransactionConflict` (retry on conflict, or serialize seeding in tests).

**Final gate:** `npm run typecheck` (0), `npm run lint` (0), `npm run test`
(0 failures; re-run once if a seed flake appears), and `scripts/agent-eval.ts`
output pasted showing every acceptance prompt returning the correct verified
result. Report `REWRITE COMPLETE` only when all boxes across all phases are
checked and outputs pasted.

---

## APPENDIX — Non-negotiable invariants (grep-able review checklist)

- [ ] No user-facing figure originates from the model (all via
      `buildVerifiedDocument` / services).
- [ ] No mutation bypasses `updateInvoiceWithLog` / `createInvoiceWithLog` /
      delete-prepare+execute; deletes always go through HITL.
- [ ] `/run` contains no `if (plan.intent === ...)` decision tree.
- [ ] No `TODO`/stub/`not implemented`; no weakened or deleted existing tests.
- [ ] Every added test asserts unconditionally and matches Section 4 numbers.
