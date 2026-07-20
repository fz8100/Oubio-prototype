# Sprint 10 — Successful Undo and History Restoration

## DeepSeek instruction

Implement the complete successful undo system for eligible update, create and local-delete logs. Read `shared-execution-rules.md`. Do not implement force undo.

## Objective

Restore supported local changes only when the record has not changed since Oubio acted, then show a structured restoration receipt and update History.

## Canonical specification sections

Sections 9.3 UndoReceipt, 14, 15.6, 16.2 undo/action surface, 18 and relevant secondary demos.

## Dependencies

Accepted Sprints 08 and 09. Delete restoration UI can be completed after Sprint 12 but its domain contract belongs here.

## Undo selection

- [x] `S10-001` `undo_action` uses validated actionLogId.
- [x] `S10-002` `undo_last` selects newest log matching requested entity/action type, EXECUTED and undoAvailable true.
- [x] `S10-003` `Undo the last invoice update` filters Invoice + UPDATE; never selects newer CREATE/DELETE.
- [x] `S10-004` REVERTED, REVERT_BLOCKED, FAILED and unavailable actions are ineligible.

## Update undo transaction

1. Load/validate ActionLog and typed before snapshot.
2. Require EXECUTED and undoAvailable.
3. Load current record.
4. Compare current version to versionAtExecution.
5. If equal, restore only approved mutable fields with conditional expected-version update.
6. Set version to current + 1.
7. Mark original log REVERTED and set revertedAt in same transaction.

- [x] Never spread a stored Prisma object into update data.
- [x] Invoice restore fields only: accountId, amountCents, status, issuedAt, dueAt, description.
- [x] Do not restore id/createdAt/updatedAt/prior version through update data.

## Create undo

- [x] Delete created record only if it exists and current version equals versionAtExecution.
- [x] Mark original CREATE log REVERTED atomically.
- [x] If edited after creation, do not delete; conflict UI is Sprint 11.
- [x] Account relation constraints and dependent records are handled safely.

## Local delete restoration domain rule

Eligible only when:

- no current record with same ID;
- no current invoice with same invoice number;
- required Account still exists;
- ActionLog remains EXECUTED/eligible.

On success restore original ID/number, approved business fields and version = deleted snapshot version + 1. Do not claim external production side effects are undoable.

## Undo API and Canvas

- [x] `POST /api/oubio/undo/[actionLogId]` validates ID/current eligibility and refetches current entity.
- [x] Return validated UndoReceipt.
- [x] Show restored entity, fields from → restoredTo, original actionLogId reference, restored version/time.
- [x] State clearly original action is reverted and cannot be undone again.
- [x] Invalidate entity/list/dashboard/account aggregates/History.
- [x] Update History item to Undone/REVERTED and remove active Undo.
- [x] Receipt reconstruction from History reflects REVERTED state accurately.

## Error/edge states

- Already undone → structured informational state, no write.
- Missing ActionLog or current record → safe recovery.
- Malformed snapshot → Error, no write.
- Account relation missing during restore → block.
- Concurrent change during transaction → no write; Manual Review path.
- Database failure → rollback record and log status together.

## Tests

- Eligible update undo exact restored field/version and log lifecycle.
- Eligible create undo.
- Duplicate undo does nothing.
- `undo_last` filters exact action/entity.
- Snapshot restrictions.
- Transaction rollback.
- History/Canvas/cache refresh.
- Delete restoration eligibility domain tests; final e2e after Sprint 12.

## Explicit non-goals

- No force undo.
- No arbitrary external-side-effect reversal claim.
- No retry of REVERT_BLOCKED action.

## Exit gate

- [x] Eligible update/create undo works atomically and increments version correctly.
- [x] Duplicate/ineligible undo never mutates.
- [x] UndoReceipt and History accurately reflect lifecycle.
- [ ] Codex audits every restore field and transaction boundary.

## Codex acceptance record

```text
Status: NOT REVIEWED
Eligible undo evidence:
Snapshot/transaction review:
Defects fixed:
Commands/results:
Reviewer/date:
```
