# Sprint 10–13 Implementation Review — Findings

**Reviewed:** Sprint 10 (Safe Undo), Sprint 11 (Conflict Manual Review), Sprint 12 (Delete Confirmation), Sprint 13 (Final Hardening)
**Reviewer:** Codex review pass
**Status:** Awaiting owner review and edits

---

## Verification Summary

| Check | Result |
|---|---|
| `npm test` | PASS — 433/433 tests across 38 files |
| `npm run typecheck` | PASS |
| `npm run build` | PASS |
| `npm run demo:verify` | PASS — 8 accounts, 14 invoices, all metrics match |
| `npm run lint` | FAIL — 1 error (line limit) |
| `npm run format:check` | FAIL — 3 files have Prettier drift |
| `npm run test:e2e` | Not run in this pass (Playwright server warm-up needed) |

Most Sprint 10–12 code is implemented and unit-tested. Sprint 13 has the underlying implementation in place but the sprint document was not closed out, and several quality gates fail.

---

## P0 — Quality Gate Failures

These must be fixed before any sprint can be accepted.

### P0-1 — `e2e/sprint-13.spec.ts` exceeds 300-line limit

- **File:** `e2e/sprint-13.spec.ts` (314 lines, max 300)
- **Detected by:** `npm run lint` (`max-lines` rule)
- **Fix:** Split into focused files, e.g.
  - `e2e/sprint-13-demo-commands.spec.ts`
  - `e2e/sprint-13-errors.spec.ts`
  - `e2e/sprint-13-a11y.spec.ts`
  - `e2e/sprint-13-cross-page.spec.ts`
  - `e2e/sprint-13-secondary-scenarios.spec.ts`

### P0-2 — `lib/demo-parser.ts` exceeds 300-line limit

- **File:** `lib/demo-parser.ts` (351 lines, max 300)
- **Detected by:** manual line count
- **Fix:** Split scenario matchers into `lib/demo-parser/scenario-a.ts` … `scenario-g.ts`, and keep `parseDemoCommand` as a thin dispatcher in the parent file.

### P0-3 — Prettier drift in 3 files

- **Files:**
  - `lib/env.ts`
  - `lib/planner/provider.ts`
  - `e2e/sprint-13.spec.ts`
- **Detected by:** `npm run format:check`
- **Fix:** `npm run format:write` (or `npx prettier --write <files>`) then re-verify with `npm run format:check`.

---

## P1 — Acceptance Records Never Filled

The mandatory Codex acceptance record at the bottom of every sprint is still `Status: NOT REVIEWED` for all four sprints. Per `shared-execution-rules.md` lines 100–105, the sprint cannot be accepted without this record.

- `docs/sprints/sprint-10-safe-undo.md:101–110` — `Status: NOT REVIEWED`
- `docs/sprints/sprint-11-conflict-manual-review.md:99–107` — `Status: NOT REVIEWED`
- `docs/sprints/sprint-12-delete-confirmation.md:120–128` — `Status: NOT REVIEWED`
- `docs/sprints/sprint-13-hardening-demo-hosting.md:160–170` — `Status: NOT REVIEWED`

**Required action:** Fill the `Status`, `… evidence`, `Defects fixed`, `Commands/results`, `Reviewer/date` fields for each sprint after the diff is reviewed.

---

## P1 — Sprint 13 Sprint-Document Hygiene

`docs/sprints/sprint-13-hardening-demo-hosting.md` was edited on disk to add a "Mandatory constrains" preamble, but **every task checkbox below remains `[ ]`** even though the underlying code IS implemented:

- `S13-001 … S13-010` (LLM provider adapter) — code is in `lib/planner/provider.ts`, `lib/planner/prompt.ts`, `lib/planner/tool-schema.ts`; tool name `plan_oubio_request` defined in `provider.ts:118` and `tool-schema.ts:66`.
- Deterministic demo-mode completeness — `lib/demo-parser.ts` (37 unit tests) + `lib/services/planner.ts:36-49`.
- Complete error matrix (14 cases) — `lib/canvas/composers-errors.ts` and `lib/canvas/composers-delete.ts`.
- Cross-page state audit — `hooks/use-canvas-restoration.ts`, `lib/canvas/persistence.ts`, `app/api/oubio/pending/[pendingActionId]/route.ts`.
- Motion and interaction polish — no evidence of a spec-19 diff.
- Accessibility final audit — partial coverage only.
- Recording utilities and full video run — `OubioEndFrame.tsx` was added (untracked) but the 2-minute recording has not been produced.
- Optional founder sandbox — `POST /api/oubio/reset` with `DEMO_RESET_TOKEN` is implemented but not end-to-end verified.
- Final quality gates / Exit gate — all unchecked.

**Required action:** Either tick each box after evidence-based review, or implement the gap and re-verify.

---

## P1 — Missing Dedicated e2e for Sprint 12

There is no `e2e/scenario-g-delete.spec.ts`. Scenario G is only covered inside `e2e/sprint-13.spec.ts` (`command 7`, `pending confirmation persists across navigation`, `expired confirmation: …`). The following Scenario-G cases from `sprint-12-delete-confirmation.md:99–107` are **not** tested at the e2e layer:

- Stale expectedVersion must not delete
- Hash mismatch path
- 5-minute expiry surfacing in the UI
- Restored delete from History round trip (the `restoreDeletedInvoice` service test in `tests/delete-routes.test.ts` covers the service, but no e2e proves the user-facing round trip)

**Required action:** Add `e2e/scenario-g-delete.spec.ts` covering the four cases above.

---

## P1 — Missing e2e Coverage for "Local delete restoration"

`sprint-12-delete-confirmation.md:117` declares "final e2e after Sprint 12" for delete restoration. The service is unit-tested in `tests/delete-restore-eligibility.test.ts`, and the API path through `app/api/oubio/undo/[actionLogId]/route.ts:58-59` is wired, but no e2e confirms the end-user round trip (delete → confirm → undo via History → invoice reappears at original number, version + 1, Summit account intact).

**Required action:** Add an e2e test that runs the full delete → confirm → undo → restore cycle and asserts the database state.

---

## P2 — Logic / Code Smell

### P2-1 — Dead ternary in `lib/history/format.ts`

- **File:** `lib/history/format.ts:99`
- **Code:** `accountLabel: entry.after?.invoiceNumber ? "" : ""`
- **Problem:** Always evaluates to `""`. The History item never populates `accountLabel`.
- **Fix:** Remove the field, or wire it to a real value (e.g. `entry.account?.name ?? ""`).

### P2-2 — `void` suppression of unused parameter

- **File:** `lib/canvas/composers-invoice-update.ts:70`
- **Code:** `void data.command;`
- **Problem:** Suppresses an unused-var warning instead of using or removing the parameter.
- **Fix:** Either render the command in the receipt or remove `command` from `InvoiceUpdateReceiptData`.

### P2-3 — Inconsistent `nextId` implementations

- **Files:**
  - `lib/canvas/composers-shared.ts:3-7` (canonical)
  - `lib/canvas/composers-undo.ts:11-15` (re-implements)
  - `lib/canvas/composers-delete.ts:6-10` (re-implements)
- **Problem:** `composers-undo.ts` and `composers-delete.ts` implement their own `composerCounter` and `nextId` instead of importing from `composers-shared.ts`. Risk of duplicate IDs between composers.
- **Fix:** Import `nextId` from `composers-shared.ts` in both files.

### P2-4 — `lastCommand` not persisted across refresh

- **File:** `app/workspace/page.tsx:212-214`
- **Problem:** `lastCommand` lives in component state. Refreshing the workspace loses the retry target. Sprint 13's "Stale session Canvas reference" was the focus, but the retry path silently degrades.
- **Fix:** Persist `lastCommand` to `sessionStorage` alongside the canvas reference, or disable Retry until a new submit succeeds.

---

## P2 — Stray Files / Working-Tree Noise

### P2-5 — Untracked Sprint 12/13 work

- Untracked new files: `app/api/oubio/cancel/`, `app/api/oubio/confirm/`, `app/api/oubio/pending/`, `app/api/oubio/reset/`, `components/canvas/OubioEndFrame.tsx`
- 27 files modified but not committed (sprints 12 & 13 work)

**Required action:** Final review and a clean commit per sprint.

### P2-6 — Stray file at repo root

- `logo.svg.txt` — not imported anywhere in the codebase.

**Required action:** Remove or move to a meaningful location.

### P2-7 — Stray log files at repo root

- `.tmp-s067-dev.err.log`, `.tmp-s067-dev.out.log`, `.tmp-ui-audit.err.log`, `.tmp-ui-audit.out.log`

**Required action:** Add to `.gitignore` or delete.

---

## P3 — Items Confirmed Working (do not re-open)

The following were verified during this review and pass:

### Sprint 10 (Safe Undo)

- `undoInvoiceUpdate`, `undoInvoiceCreate`, `restoreDeletedInvoice`, `undoLast` filter, `validateEligible` — all implemented.
- `tests/invoice-undo.test.ts` (13 cases), `tests/delete-restore-eligibility.test.ts` (10 cases), `tests/create-undo-eligibility.test.ts` (11 cases) — all pass.
- Restore field restrictions: `lib/services/invoice-undo.ts:186-237` only restores `accountId / amountCents / status / issuedAt / dueAt / description` and never touches `id / createdAt / updatedAt`. Conditional `updateMany` with `where: { id, version }` increments version atomically.

### Sprint 11 (Conflict Manual Review)

- `e2e/scenario-f-conflict.spec.ts` covers the exact 13-step Scenario F sequence including the `force undo` absence check, the `Review required` tab, `Open invoice in CRM` button, and "data preserved" assertions.
- `tests/composers-manual-review.test.ts:85-92` explicitly forbids the "force undo" string in the rendered output.
- `lib/services/invoice-undo-blocked.ts` correctly marks `REVERT_BLOCKED` without mutating the entity.

### Sprint 12 (Delete Confirmation)

- `lib/services/delete-hash.ts` implements `stableJsonStringify` (key-sorted) and SHA-256 hash.
- `lib/services/delete-invoice.ts:185-262` performs the 9-step transaction: `claim → delete → log → mark EXECUTED`.
- `tests/delete-confirmation.test.ts:115-148` covers hash mismatch, replay, malformed payload, `acknowledged: false`, mismatched body/path.
- `tests/delete-routes.test.ts` covers end-to-end happy path + replay.
- `POST /api/oubio/confirm/[pendingActionId]` and `POST /api/oubio/cancel/[pendingActionId]` reject replay/already-used requests without mutation.

### Sprint 13 (Provider, Demo Mode, Errors)

- Provider adapter behind `lib/planner/provider.ts` supports `openai` and `anthropic` (plus custom base URLs).
- Tool name `plan_oubio_request` defined in `provider.ts:118` and `tool-schema.ts:66`.
- System prompt restricts to planning only (`lib/planner/prompt.ts:1-43`).
- Compact invoice/account fields, no ActionLog data in prompt, integer cents, repair retry once, then `UNKNOWN`.
- `tests/provider-planner.test.ts` (9 cases), `tests/planner-service.test.ts` (3 cases), `tests/planner.test.ts` (15 cases) all pass.
- `lib/demo-parser.ts` is the deterministic recognizer behind `lib/services/planner.ts:36-49`.
- `tests/demo-parser.test.ts` (37 cases) covers all 7 demo commands and edge cases.
- The 7 demo commands render correctly in `e2e/sprint-13.spec.ts:9-162`.
- `POST /api/oubio/reset` enforces `FOUNDER_SANDBOX=true` + `DEMO_RESET_TOKEN` and rejects concurrent resets.

---

## Recommended Next Steps (in order)

1. Split `e2e/sprint-13.spec.ts` (314 lines) and `lib/demo-parser.ts` (351 lines) to satisfy the 300-line rule (P0-1, P0-2).
2. Run `npm run format:write` to fix Prettier drift in `lib/env.ts`, `lib/planner/provider.ts`, `e2e/sprint-13.spec.ts` (P0-3).
3. Remove the dead `accountLabel` ternary in `lib/history/format.ts:99` and unify `nextId` between `composers-undo.ts` / `composers-delete.ts` / `composers-shared.ts` (P2-1, P2-3).
4. Add the missing e2e: dedicated `e2e/scenario-g-delete.spec.ts` covering expiry, hash-mismatch, stale-version, and the full delete → undo → restore round trip (P1).
5. Commit the untracked Sprint 12/13 work (5 new directories, 27 modified files, plus `OubioEndFrame.tsx`) per the share rules (P2-5).
6. Fill the Codex acceptance record on `sprint-10`, `sprint-11`, `sprint-12`, `sprint-13`. Tick the Sprint 13 checkboxes only after producing the required evidence (recording, motion comparison, a11y audit, full e2e run) (P1).
7. Record and review the 0:00–2:00 video per the Sprint 13 choreography table before closing the sprint.
8. Clean up `logo.svg.txt` and `.tmp-*.log` files at repo root, and add `.tmp-*.log` to `.gitignore` (P2-6, P2-7).
