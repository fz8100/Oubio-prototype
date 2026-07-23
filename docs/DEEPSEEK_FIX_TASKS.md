# Oubio — Agentic Rewrite: FIX TASKS (for DeepSeek v4 Pro)

A review of your agentic-rewrite implementation (Phases 1–6) found the code
typechecks, lints, and passes all 526 tests, **but** six defects remain. Two are
real (one functional **blocker**, one **test-integrity violation** of the
original spec); four are hardening gaps. This document is the authoritative
punch-list. Fix **every** item. Do not close this out until all boxes are
checked and every verification command below has been run with its output
pasted.

This is a companion to `docs/OUBIO_AGENTIC_REWRITE.md`. All invariants,
reference numbers (Section 4), and operating rules from that spec still apply
here unchanged.

---

## 0. OPERATING RULES — READ AND OBEY (non-negotiable)

These are the same rules as the rewrite spec, **plus** anti-deferral controls
added because the last pass silently skipped test-quality requirements.

1. **No deferral / no stubs / no silent skips.** You will fix every task in this
   file in this pass. You may NOT decide a task is "optional", "minor", "can be
   done later", or "already good enough" and skip it. If you believe a task is
   wrong, you must still do it and add a note explaining your disagreement — you
   may not silently drop it.
2. **One task fully, then the next.** Complete a task's checklist + tests +
   verification + acceptance before moving on. Do not interleave.
3. **THE TRUST INVARIANT still holds.** Every user-facing figure is computed by
   the server in `buildVerifiedDocument` / the write services. No fix may let a
   model-supplied number reach the UI.
4. **Writes stay deterministic.** No fix may change write semantics, bypass
   HITL, or skip the ActionLog.
5. **Airtight assertions (this is now a graded requirement).** Never wrap a
   correctness assertion in `if (cond) { expect(...) }` — it skips silently and
   passes falsely. Pattern you MUST use everywhere:
   ```ts
   // WRONG — silently passes if the block is the wrong type:
   if (doc.blocks[0]!.type === "metric_grid") {
     expect(doc.blocks[0]!.metrics[0]!.value).toBe("$10,800");
   }

   // RIGHT — assert the discriminant HARD first, then narrow, then assert:
   const block = doc.blocks[0]!;
   expect(block.type).toBe("metric_grid");
   if (block.type !== "metric_grid") throw new Error("unreachable");
   expect(block.metrics[0]!.value).toBe("$10,800");
   ```
   (The `expect(...).toBe(...)` before the narrow is what fails the test loudly.
   The `throw` after it is only to satisfy the type-narrower; it is never hit
   once the hard assert passes.)
6. **Definition of Done (every task):**
   - Checklist implemented in code (not described).
   - Tests written and passing, including the adversarial/negative cases named.
   - `npm run typecheck` → 0 errors. `npm run lint` → 0 warnings.
   - Affected test files pass (`npx vitest run tests/<file>`). Full suite once at
     the end.
   - Paste the command output as proof.
7. **Scope discipline.** Source files cap at 300 lines (extract helpers). Do not
   refactor or reformat unrelated code. Do not weaken or delete any existing
   passing assertion to "make it green" — strengthen only.
8. **Per-task report:** `Fix <id> — DONE`, files changed, checklist ticked,
   tests added/edited (names incl. adversarial cases), pasted command output.

### 0.1 MANDATORY COMPLETION LEDGER (fill this in your final message)

You must reproduce and complete this table verbatim at the end. Any row marked
anything other than ✅ DONE means the job is not finished.

| Fix | Title | Status | Proof pasted? |
|-----|-------|--------|---------------|
| F1  | Charts usable by the live model (schema + prompt + robust build) | ⬜ | ⬜ |
| F2  | Airtight all silent-skip test assertions | ⬜ | ⬜ |
| F3  | Discriminated render block schemas (per-kind validation) | ⬜ | ⬜ |
| F4  | Graceful out-of-scope / no-tool-call surface | ⬜ | ⬜ |
| F5  | Amount filter min/max boundary semantics aligned + documented | ⬜ | ⬜ |
| F6  | Live acceptance run via agent-eval (all prompts correct) | ⬜ | ⬜ |

---

## 1. REFERENCE NUMBERS (from `docs/OUBIO_AGENTIC_REWRITE.md` §4 — do not restate wrong)

14 invoices. **All=$85,050 · Pending 5=$29,600 · Overdue 4=$28,250 · Paid
4=$25,300 · Draft 1=$1,900 · Outstanding(P+O) 9=$57,850.**
- Highest pending: **INV-2026-1047 (Nova Retail, $10,800 / 1080000¢)**.
- Highest overdue: **INV-2026-1043 (Harbor Health Systems, $15,200 / 1520000¢)**.
- Per-account outstanding: Harbor **$17,950** > Nova **$17,050** > Summit
  **$8,250** > Northstar **$7,800** > Acme **$4,500** > Peak **$2,300**.
- By-status counts: Pending 5, Overdue 4, Paid 4, Draft 1.

Any numeric test expectation MUST match this table exactly.

---

## FIX F1 — 🔴 BLOCKER: charts are unusable by the live model

### Problem
`chart` blocks only render correctly when the caller hand-writes a perfect spec.
A live model cannot, because it is given **no** structural guidance:
- `lib/agent/render.ts` → `buildChartBlock` requires `block.groupBy`
  (`"status"|"account"`). If `groupBy` is missing/invalid, `aggregate_invoices`
  runs ungrouped → `groups` is `undefined` → every category maps to `0` → the
  chart renders **all zeros**.
- `lib/agent/tool-schemas.ts` → the `render` tool's `blocks.items` schema only
  declares `{ kind }`. It exposes **no** `chartType` / `groupBy` / `categories`
  / `series` fields at all.
- `lib/agent/prompt.ts` → mentions "optional chart" once, with **no** example of
  the chart block shape and **no** mention of `groupBy`.

The unit tests pass only because they bypass the model
(`tests/agent-render.test.ts` line ~296 hardcodes `groupBy:"status"`). In
production the model gets no signal to supply `groupBy`, so charts break. This
violates Phase 2 (comparison "+ optional chart") and Phase 3 T3.2.

### Root-cause files
- `lib/agent/render.ts` (`buildChartBlock`, ~L188–232)
- `lib/agent/tool-schemas.ts` (`render` schema, ~L162–195)
- `lib/agent/prompt.ts` (chart guidance)

### Fix checklist
- [ ] **Prompt:** In `lib/agent/prompt.ts`, add an explicit CHARTS section with a
      worked example that includes every required field. Example to include
      verbatim-ish:
      ```
      CHARTS: To draw a chart you MUST supply chartType, groupBy, categories,
      and series. groupBy is REQUIRED ('status' or 'account'); categories are
      the exact group keys to plot; each series uses an 'agg' source.
        'invoices by status (donut)' →
          render({ title:'By Status', blocks:[{ kind:'chart', chartType:'donut',
            groupBy:'status', categories:['Pending','Overdue','Paid','Draft'],
            series:[{ label:'Count', source:{ agg:'count' } }] }] })
        'outstanding by account (bar)' →
          render({ title:'Outstanding by Account', blocks:[{ kind:'chart',
            chartType:'bar', groupBy:'account',
            categories:['Harbor Health Systems','Nova Retail','Summit'],
            series:[{ label:'Outstanding', source:{ agg:'sum',
              filter:{ statuses:['Pending','Overdue'] } } }] }] })
      ```
- [ ] **Schema:** Expose the chart block shape in the `render` tool schema (see
      F3 — the discriminated block schema — this requirement is shared; if you
      do F3 first, F1's schema half is satisfied by the chart branch there). At
      minimum the model must see `chartType` (enum donut|bar|line), `groupBy`
      (enum status|account), `categories` (string[]), and `series`
      (`[{ label, source, semantic? }]`).
- [ ] **Robust build (no silent zeros):** In `buildChartBlock`, if `groupBy` is
      missing or not one of `status|account`, do NOT emit an all-zero chart.
      Instead default nothing silently — either (a) treat a chart with no valid
      `groupBy` as an error the engine surfaces, or (b) if `categories` clearly
      match status names, infer `groupBy:'status'`; if they match account names,
      infer `groupBy:'account'`. Pick ONE approach, implement it fully, and make
      it deterministic. A chart must never render all-zero data points because of
      a missing `groupBy`.
- [ ] Keep `buildChartBlock` (and any new helper) within the 300-line file cap;
      extract to `lib/agent/render-helpers.ts` if needed.

### Tests (`tests/agent-render.test.ts` + `tests/agent-engine.test.ts`, airtight)
- [ ] **Happy path (status donut):** chart spec with `groupBy:'status'`,
      categories `['Pending','Overdue','Paid','Draft']`, `series:[{label:'Count',
      source:{agg:'count'}}]` → data length 4; Pending=5, Overdue=4, Paid=4,
      Draft=1. (Assert each unconditionally per Rule 5.)
- [ ] **Happy path (account bar, sum):** `groupBy:'account'`,
      categories `['Harbor Health Systems','Nova Retail']`,
      `series:[{label:'Outstanding',source:{agg:'sum',filter:{statuses:['Pending','Overdue']}}}]`
      → Harbor=1795000, Nova=1705000.
- [ ] **ADVERSARIAL — missing groupBy must NOT yield a silent all-zero chart:**
      build a chart spec with `groupBy` omitted. Assert your chosen behavior
      explicitly: either the engine returns an error/text surface, OR the
      inferred grouping produces the correct non-zero values. Assert the exact
      outcome — the test must FAIL if the old all-zero behavior returns.
- [ ] **Engine-level (mocked fetch):** mock the model to call `aggregate` then
      `render` with a full chart spec → assert the rendered chart has the correct
      server-computed data points. This proves the end-to-end path the live model
      will take.

### Verification pointers (run and paste)
```bash
grep -n "groupBy" lib/agent/prompt.ts        # must now show a CHART example, not only aggregate examples
grep -n "chartType\|categories\|series" lib/agent/tool-schemas.ts   # chart fields now exposed
npx vitest run tests/agent-render.test.ts tests/agent-engine.test.ts
```
Expected: prompt shows a chart render example incl. `groupBy`; schema exposes
chart fields; both test files green with the new adversarial chart test present.

### Definition of Done
A live model, given only the tool schema + system prompt, has everything it
needs to emit a valid chart; and a chart missing `groupBy` can never render as
all-zeros without the test suite catching it.

---

## FIX F2 — 🟠 SPEC VIOLATION: silent-skip test assertions

### Problem
~20 tests wrap the core figure/row assertion inside an **unguarded**
`if (doc.blocks[0]!.type === "...") { expect(...) }` where the block type is NOT
hard-asserted first. If a regression makes `render` emit an `error`/`text`
surface instead of the expected block, the value assertion is silently skipped
and the test still passes green. This directly violates Operating Rule 6 of
`docs/OUBIO_AGENTIC_REWRITE.md` ("Airtight assertions").

### Exact offenders to fix (verify current line numbers before editing)
- `tests/agent-render.test.ts`: lines ~65, 101, 128, 153, 209, 278, 365, 395,
  493, 540, 583.
- `tests/agent-engine.test.ts`: lines ~159, 209, 252, 397, 449, 497, 600, 622,
  873, 955, 1056.
- `tests/agent-writes.test.ts`: line ~323.

(Tests that already hard-assert the type immediately before the narrow — e.g.
`agent-render.test.ts:36`, `agent-engine.test.ts:110`, `agent-writes.test.ts:107`
— are correct; leave them, but confirm they follow the Rule 5 pattern.)

### Fix checklist
- [ ] For **every** `if (block.type === X) { expect(...) }` in the agent test
      files where the assertion's correctness depends on the branch being taken,
      convert to the airtight pattern from Rule 5: a hard
      `expect(block.type).toBe(X)` (or `.toEqual`) BEFORE the narrow, then the
      value assertions, unconditionally.
- [ ] Do this in `tests/agent-render.test.ts`, `tests/agent-engine.test.ts`,
      `tests/agent-writes.test.ts`, and check `tests/agent-tools.test.ts` and
      `tests/canvas-text-block.test.ts` for the same pattern while you are there.
- [ ] Do NOT delete or weaken any assertion. You are only ADDING a hard
      discriminant assertion in front of each narrow. The set of values asserted
      must be identical or larger.
- [ ] Prove the guard works: for at least ONE converted test, temporarily change
      the expected block type to a wrong value locally, confirm it now FAILS
      loudly (previously it would have passed), then revert. State in your report
      that you performed this check.

### Verification pointers (run and paste)
This grep must return **zero** lines where an `if (…type === …)` narrow is NOT
preceded by a hard type assertion. The simplest proof: show that every remaining
`if (doc.blocks[...]!.type ===` in the agent tests has an `expect(...type).toBe`
on the immediately preceding non-blank line.
```bash
# List all narrows; manually confirm each has a preceding hard assert:
grep -n -B1 "if (doc.blocks\[.*\]!\.type ===" tests/agent-*.test.ts
npx vitest run tests/agent-render.test.ts tests/agent-engine.test.ts tests/agent-writes.test.ts
```
Expected: every `-B1` context line before a narrow is an
`expect(...type).toBe(...)`; all three files green.

### Definition of Done
No correctness assertion in the agent test suite can be silently skipped by a
wrong-type block. Every figure check runs unconditionally once its discriminant
is proven.

---

## FIX F3 — 🟡 render tool schema too thin (root cause behind F1)

### Problem
`lib/agent/tool-schemas.ts` declares the `render` tool's `blocks` array items as
`{ kind }` with `required:["kind"]` and no per-kind structure. The model gets no
schema-level contract for `metrics.items[].source`, `table.keys/columns`, or the
chart fields. Providers can't validate block shape; a malformed block is parsed
loosely and silently yields empty/zero output instead of an error.

### Fix checklist
- [ ] Replace the loose block item schema with a discriminated structure so each
      `kind` advertises its real fields. Use JSON-schema `oneOf` keyed on `kind`,
      or (if your provider tolerates it better) a single object whose properties
      cover all kinds with clear descriptions. Each kind must expose:
      - `metrics`: `items: [{ label, source }]` where `source` is one of the
        three shapes (`{agg,field?,filter?}` | `{invoiceNumber,field}` |
        `{accountName,field}`); optional `columns` (2|3|4).
      - `table`: `entity` (invoice|account), `keys: string[]`,
        `columns: [{ key, label, align?, format? }]`, optional `title`,
        `emptyMessage`, `footerLabel`.
      - `chart`: `chartType`, `groupBy`, `categories`, `series` (satisfies F1).
      - `note`: `text: string`.
- [ ] Keep the runtime tolerant: unknown/extra fields must still be ignored
      safely (never throw on a stray property), and unknown table keys must
      still be dropped with the existing "unknown keys omitted" subtitle. The
      schema tightening is guidance for the model, not a new failure mode for the
      server.
- [ ] Do not exceed the 300-line cap in `tool-schemas.ts`; split into
      `render-tool-schema.ts` if needed and re-export.

### Tests (`tests/agent-render.test.ts` and/or a new `tests/render-schema.test.ts`)
- [ ] Assert the exported `render` schema contains the per-kind fields (e.g.
      the schema JSON, when stringified, includes `"chartType"`, `"categories"`,
      `"keys"`, `"source"`). This is a cheap structural guard so the schema can't
      silently regress to `{ kind }`-only again.
- [ ] Keep an existing engine test (mocked fetch) that drives a full multi-block
      render (metrics + table + chart + note) → valid document with
      server-computed values. If one already exists, confirm it still passes;
      otherwise add it.

### Verification pointers (run and paste)
```bash
grep -n "chartType\|categories\|keys\|source" lib/agent/tool-schemas.ts lib/agent/render-tool-schema.ts 2>/dev/null
npx vitest run tests/agent-render.test.ts tests/agent-engine.test.ts
npm run typecheck
```
Expected: render schema now advertises per-kind fields; tests green; 0 type
errors.

### Definition of Done
The `render` tool schema is a faithful contract for all four block kinds; a
provider validating against it would reject a malformed block, and the model has
enough to build any block without reading the prompt prose.

---

## FIX F4 — 🟡 out-of-scope / no-tool-call returns an ERROR, not a graceful surface

### Problem
`lib/agent/engine.ts` (~L149–154): if the model replies with prose and no tool
call, `runAgent` returns `composeErrorDoc("No tool calls", …)` — an ERROR
surface. Rewrite spec T6.1 requires out-of-scope prompts to produce a graceful
`text`/empty surface, not something framed as an error/crash.

### Fix checklist
- [ ] In `runAgent`, when the model returns assistant content but **no** tool
      calls, render the model's prose as a graceful surface instead of an error:
      build a `READY` (or a neutral, non-ERROR) `CanvasDocument` containing a
      `text` block (tone `neutral`) with the model's message — reuse the existing
      `text` block + `buildVerifiedDocument`'s note path, or a small dedicated
      composer. Do NOT invent figures; a text/empty surface only.
- [ ] Preserve the genuine failure surfaces: no API key, LLM transport failure
      (`callChat` returns null), invalid render spec, write failure, and
      step-cap remain ERROR surfaces. Only the "model chose to answer in prose /
      out-of-scope" case becomes the graceful text surface.
- [ ] If the model returns neither content nor tool calls (truly empty), keep a
      graceful empty/text surface — still not a crash.

### Tests (`tests/agent-engine.test.ts`, airtight, mocked fetch)
- [ ] **Out-of-scope prose:** mock the model to return
      `{ content: "I can only help with invoices and accounts.", tool_calls: [] }`
      → assert the returned doc is a graceful surface: `doc.status` is NOT
      `"ERROR"`, `doc.blocks[0].type === "text"` (hard-assert per Rule 5), and
      the body contains the model's message.
- [ ] **Genuine transport failure still errors:** mock `fetch` to return
      `!ok` / throw → assert an ERROR surface (regression guard so F4 doesn't
      swallow real failures).

### Verification pointers (run and paste)
```bash
grep -n "No tool calls\|type: \"text\"\|tone:" lib/agent/engine.ts
npx vitest run tests/agent-engine.test.ts
```
Expected: the "no tool calls" path now builds a text surface; both new tests
green.

### Definition of Done
An out-of-scope or refusal-style model reply renders as a calm text/empty
surface; real transport/step-cap/write failures still render as errors.

---

## FIX F5 — 🔵 amount filter boundary semantics (min exclusive vs max inclusive)

### Problem
`lib/agent/tool-helpers.ts` (`applyInvoiceFilters`, ~L98–105):
`minimumAmountCents` uses `>` (exclusive) while `maximumAmountCents` uses `<=`
(inclusive). So "invoices of at least $5,000" (`minimumAmountCents:500000`)
drops invoices that are exactly $5,000. This asymmetry is surprising for a field
named `minimum…`.

### Fix checklist
- [ ] Make `minimumAmountCents` **inclusive** (`>=`) so it matches the inclusive
      `maximumAmountCents` and the natural meaning of "minimum". Update
      `applyInvoiceFilters` accordingly.
- [ ] Update the schema descriptions in `lib/agent/tool-schemas.ts` (both the
      `query_invoices` and the `aggregate_invoices.filter` copies): change
      "Minimum amount in cents (exclusive)." → "Minimum amount in cents
      (inclusive)." Keep max documented as inclusive.
- [ ] Run the FULL suite to confirm no existing test depended on the exclusive
      behavior. If a test breaks, fix it to the correct inclusive expectation
      (matching §4 numbers) — do NOT revert the semantics to keep a stale test
      green.

### Tests (`tests/agent-tools.test.ts`, airtight)
- [ ] **Boundary inclusive-min:** pick a real seed amount (verify it against the
      seed first) and assert that filtering with `minimumAmountCents` equal to
      that exact amount **includes** that invoice.
- [ ] **Boundary inclusive-max:** assert `maximumAmountCents` equal to an exact
      amount still **includes** that invoice (existing behavior — lock it in).

### Verification pointers (run and paste)
```bash
grep -n "minimumAmountCents\|maximumAmountCents" lib/agent/tool-helpers.ts lib/agent/tool-schemas.ts
npx vitest run tests/agent-tools.test.ts
npm run test   # full suite — confirm nothing depended on the old exclusive min
```
Expected: min uses `>=`; schema says "inclusive"; boundary tests green; full
suite green.

### Definition of Done
`minimumAmountCents` and `maximumAmountCents` are both inclusive and documented
as such, with boundary tests proving it.

---

## FIX F6 — 🔵 live acceptance run (the gate that was never executed)

### Problem
The rewrite's Phase 2 / Final gates require pasting `scripts/agent-eval.ts`
output against the **live** model for the acceptance prompts. That was never
run, so live-model behavior (especially charts and multi-block renders — see F1)
is unproven. `scripts/agent-eval.ts` exists but its output was not captured.

### Fix checklist
- [ ] Ensure `scripts/agent-eval.ts` covers, at minimum, every acceptance prompt
      from the rewrite spec §2.2 / §6.2, PLUS at least one **chart** prompt (to
      prove F1 live):
      - "show me the pending invoice with the highest amount" → INV-2026-1047 /
        $10,800
      - "top 3 accounts by outstanding balance" → Harbor, Nova, Summit
      - "how much are we owed" → $57,850
      - "which invoices are due this month" → 10
      - "compare Acme and Northstar outstanding"
      - "chart invoices by status" (or similar) → a non-empty donut/bar with
        Pending 5 / Overdue 4 / Paid 4 / Draft 1 **(this must NOT be all zeros)**
      - "mark the largest pending invoice as paid" → proposes update on
        INV-2026-1047 (read-then-write path)
      - one out-of-scope prompt (e.g. "what's the weather") → graceful text
        surface (proves F4 live)
- [ ] Run it against the live model with `PLANNER_API_KEY` set and a seeded
      `SessionDataSource`. Paste the full output.
- [ ] For every prompt, the printed title + figures must match §4. If any prompt
      returns a wrong or empty figure (charts especially), that is a real defect
      — go back and fix F1/F3/prompt until it is correct. Do not paste a passing
      claim you did not observe.

### Verification pointers (run and paste)
```bash
# with PLANNER_API_KEY available in the environment:
npx tsx scripts/agent-eval.ts
```
Expected: pasted output where each acceptance prompt (including the chart and the
out-of-scope prompt) shows the correct verified figure / graceful surface. All
values match §4.

### Definition of Done
Every acceptance prompt, run against the live model, returns the correct
server-verified result — including a non-empty chart and a graceful out-of-scope
surface — with output pasted.

---

## FINAL GATE (do not report done until ALL are true, with output pasted)

- [ ] `npm run typecheck` → 0 errors. (paste)
- [ ] `npm run lint` → 0 warnings. (paste)
- [ ] `npm run test` → 0 failures (re-run once if a seed flake appears). (paste)
- [ ] `npx tsx scripts/agent-eval.ts` → every acceptance prompt correct,
      including chart + out-of-scope. (paste)
- [ ] The MANDATORY COMPLETION LEDGER (§0.1) reproduced with every row ✅ DONE.
- [ ] Per-fix reports (F1–F6) with files changed, tests added, and pasted output.

## APPENDIX — grep-able review checklist (reviewer will run these)

- [ ] `grep -n "groupBy" lib/agent/prompt.ts` → shows a CHART render example, not
      only aggregate examples. (F1)
- [ ] `grep -n "chartType\|categories\|series\|keys\|source" lib/agent/tool-schemas.ts lib/agent/render-tool-schema.ts 2>/dev/null`
      → render schema advertises per-kind fields. (F1/F3)
- [ ] `grep -n -B1 "if (doc.blocks\[.*\]!\.type ===" tests/agent-*.test.ts` →
      every narrow is preceded by a hard `expect(...type).toBe(...)`. (F2)
- [ ] `grep -n "type: \"text\"\|tone:" lib/agent/engine.ts` → no-tool-call path
      builds a text surface, not an error. (F4)
- [ ] `grep -n "minimumAmountCents" lib/agent/tool-helpers.ts` → uses `>=`;
      schema description says "inclusive". (F5)
- [ ] No `TODO`/`FIXME`/"not implemented"/stub introduced by any fix.
- [ ] No existing passing assertion weakened or deleted; charts never render
      all-zero silently; out-of-scope never crashes.

Report `FIXES COMPLETE` only when every box above is checked and every command
output is pasted.
