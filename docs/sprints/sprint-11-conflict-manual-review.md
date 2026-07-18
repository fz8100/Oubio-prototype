# Sprint 11 — Conflict-Safe Undo and Manual Review

## DeepSeek instruction

Implement exact Scenario F. Read `shared-execution-rules.md`. The core requirement is refusal to overwrite newer CRM work; never add force undo.

## Objective

Demonstrate that Oubio detects a post-action host edit, makes no data change, marks the action for review and clearly explains the conflict.

## Canonical specification sections

Scenario F, ManualReviewBlock, Sections 14.1/14.4, 15 blocked state, 18 and video 1:15–1:39.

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

- [ ] Invoice remains Paid, `$11,250`, version 3 after blocked undo.
- [ ] It is never restored to Pending/`$10,800` automatically.
- [ ] Original log status becomes REVERT_BLOCKED and undoAvailable is treated unavailable.
- [ ] No second automatic attempt and no force endpoint/control.

## Manual Review exact content

- [ ] Amber review icon.
- [ ] Title `Undo requires manual review`.
- [ ] Primary message: `Oubio did not undo this action because doing so could overwrite a newer CRM change.`
- [ ] Entity Invoice / `INV-2026-1047` and action timestamp.
- [ ] Expected version 2 and current version 3 may be shown as supporting developer/demo detail, not confusing primary copy.
- [ ] Desktop three-column comparison:
  - Before Oubio: Pending, `$10,800`.
  - After Oubio: Paid, `$10,800`.
  - Current CRM state: Paid, `$11,250`.
- [ ] Explicit changed-after-action list identifies Amount `$10,800` → `$11,250`.
- [ ] `Open invoice in CRM` is functional.
- [ ] No Force Undo button.
- [ ] At narrow widths, comparisons stack in the same chronological order with labels intact.

## History behavior

- [ ] Blocked item text `Undo blocked for INV-2026-1047` or exact equivalent.
- [ ] Status `Review required`.
- [ ] Explanation `The record changed after Oubio’s action`.
- [ ] `Review in Canvas` reconstructs the ManualReview document.
- [ ] No active Undo control on blocked item.
- [ ] Review-required tab includes it and counts refresh immediately.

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

- [ ] Exact Scenario F works after every clean reset.
- [ ] Database proves newer amount/version were preserved.
- [ ] Manual Review visually explains the refusal without raw JSON.
- [ ] History and Canvas remain consistent.
- [ ] Codex treats any overwrite or force path as P0.

## Codex acceptance record

```text
Status: NOT REVIEWED
Scenario F database evidence:
Manual Review/History evidence:
Defects fixed:
Commands/results:
Reviewer/date:
```
