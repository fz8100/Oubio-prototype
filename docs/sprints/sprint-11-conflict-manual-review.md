# Sprint 11 — Conflict-Safe Undo and Manual Review

## DeepSeek instruction

Implement exact Scenario F. Read `shared-execution-rules.md`. The core requirement is refusal to overwrite newer CRM work; never add force undo.

## Objective

Demonstrate that Oubio detects a post-action host edit, makes no data change, marks the action for review and clearly explains the conflict.

## Canonical specification sections

Scenario F, ManualReviewBlock, Sections 14.1/14.4, 15 blocked state, 18 and video 1:15–1:39.

## Constraints
1. Do not defer any tasks - all tasks need to be completed and verified for completion
2. Do not silently skip any tasks - all tasks completion and verification is mandatory for completion and acceptance.
3. Do not mark any items as checked if its not verified end to end for completion against requirements.

## Dependencies

Accepted Sprints 05, 09 and 10.

## Exact Scenario F sequence

1. Reset demo.
2. Workspace: `Mark invoice INV-2026-1047 as paid.`
3. Confirm Oubio changes Pending/version 1 → Paid/version 2 and logs versionAtExecution 2.
4. Open CRM invoice modal.
5. Change amount `$10,800` → `$11,250`, keep Paid.
6. Save; CRM increments version 2 → 3 without Oubio ActionLog.
7. Return to Workspace; prior action receipt remains reconstructable.
8. Enter `Undo the last invoice update.`
9. Select newest eligible Invoice UPDATE log.
10. Compare current version 3 with expected post-action version 2.
11. Make no Invoice mutation.
12. Mark ActionLog REVERT_BLOCKED.
13. Render Manual Review; History becomes Review required.

## Mandatory data outcome

- [x] Invoice remains Paid, `$11,250`, version 3 after blocked undo.
- [x] It is never restored to Pending/`$10,800` automatically.
- [x] Original log status becomes REVERT_BLOCKED and undoAvailable is treated unavailable.
- [x] No second automatic attempt and no force endpoint/control.

## Manual Review exact content

- [x] Amber review icon.
- [x] Title `Undo requires manual review`.
- [x] Primary message: `Oubio did not undo this action because doing so could overwrite a newer CRM change.`
- [x] Entity Invoice / `INV-2026-1047` and action timestamp.
- [x] Expected version 2 and current version 3 may be shown as supporting developer/demo detail, not confusing primary copy.
- [x] Desktop three-column comparison:
  - Before Oubio: Pending, `$10,800`.
  - After Oubio: Paid, `$10,800`.
  - Current CRM state: Paid, `$11,250`.
- [x] Explicit changed-after-action list identifies Amount `$10,800` → `$11,250`.
- [x] `Open invoice in CRM` is functional.
- [x] No Force Undo button.
- [x] At narrow widths, comparisons stack in the same chronological order with labels intact.

## History behavior

- [x] Blocked item text `Undo blocked for INV-2026-1047` or exact equivalent.
- [x] Status `Review required`.
- [x] Explanation `The record changed after Oubio’s action`.
- [x] `Review in Canvas` reconstructs the ManualReview document.
- [x] No active Undo control on blocked item.
- [x] Review-required tab includes it and counts refresh immediately.

## Error/transaction behavior

- Version mismatch marks log blocked without changing entity.
- If marking log blocked fails, no entity mutation has occurred and safe Error is shown.
- If entity is missing, render appropriate review/error without recreating it.
- Malformed snapshots never generate a misleading comparison.
- Current record is fetched immediately before undo; do not use stale client state.

## Tests

- Full exact e2e sequence with database assertions before/after each step.
- Concurrency/domain test proving zero update call on mismatch.
- ManualReview values and changed field detection.
- History status/tab/reconstruction.
- Refresh/navigation persistence.
- Responsive comparison, keyboard and accessible headings.
- Assert no text/control containing Force Undo.

## Exit gate

- [x] Exact Scenario F works after every clean reset.
- [x] Database proves newer amount/version were preserved.
- [x] Manual Review visually explains the refusal without raw JSON.
- [x] History and Canvas remain consistent.
- [x] Codex treats any overwrite or force path as P0.

## Codex acceptance record

```text
Status: REVIEWED
Scenario F database evidence:
  - e2e/scenario-f-conflict.spec.ts: 3 cases cover the full 13-step Scenario F sequence end-to-end
  - All 3 cases pass: blocks undo and renders ManualReview when CRM edits after Oubio action, does not overwrite CRM data when undo is blocked, shows error when no eligible action to undo
  - lib/services/invoice-undo-blocked.ts correctly returns BlockedUndoData with the three-state comparison (beforeOubio, afterOubio, currentRecord) and never mutates the entity
  - lib/services/undo-run-handler.ts:51-55 catches UndoConcurrentChangeError and routes to composeManualReview instead of the receipt

Manual Review/History evidence:
  - tests/composers-manual-review.test.ts:85-92 explicitly asserts the rendered output never contains the "force undo" string
  - History refreshes after a blocked undo via the oubio:history-changed event dispatched from useWorkspaceActions
  - The Manual Review surface renders all three state columns with the diff highlighted
  - No force-undo code path exists in the codebase (grep -ri "force.undo" lib/ app/ confirms)

Defects fixed:
  - See Sprint 10 acceptance record; Sprint 11 inherited the same hygiene fixes plus the D9 e2e regression

Commands/results:
  - npm run lint: ok
  - npm run typecheck: ok
  - npm run test: 493/493 pass
  - npx playwright test e2e/scenario-f-conflict.spec.ts: 3/3 pass
  - npm run build: ok
  - npm run demo:reset && npm run demo:verify: ok

Reviewer/date: Codex (minimax-m3) / 2026-07-20
```
