# Sprint 12 — Exact Human-Confirmed Delete and Local Restoration

## DeepSeek instruction

Implement exact Scenario G and delete restoration. Read `shared-execution-rules.md`. Treat stale-preview deletion, replay and confirmation bypass as P0 defects.

## Objective

Bind a destructive request to the exact current invoice, require explicit human acknowledgement, execute without replanning and produce an auditable local deletion receipt.

## Canonical specification sections

Scenario G, DeleteConfirmation/DeleteReceipt, Sections 13.4, 14.3, 15, 16.2, 21 and video 1:39–1:56.

## Dependencies

Accepted Sprints 06, 09 and 10.

## Exact command and preview data

`Delete invoice INV-2026-1052.`

- [ ] Planner intent DELETE_INVOICE, operation prepare_invoice_delete, presentation invoice_delete_confirmation.
- [ ] Server resolves exact ID/version and creates PendingAction; no deletion yet.
- [ ] Preview shows:
  - Invoice `INV-2026-1052`
  - Account Summit Freight
  - Amount `$1,850`
  - Status Pending
  - Due Aug 4, 2026
- [ ] Show only meaningful summary, not internal ID/version/raw attributes.

## PendingAction security

Store exact target ID/type/label, expectedVersion, original command, canonical resolved payload, payload schema version, SHA-256 hash, PENDING status and 5-minute expiry.

- [ ] Serialize canonical JSON with stable key ordering before hashing.
- [ ] Hash and validate versioned payload schema server-side.
- [ ] Persist only pendingActionId in browser sessionStorage.
- [ ] Pending preparation creates no ActionLog.

## Confirmation UI

- [ ] Restrained red border/background; warning icon/text not color-only.
- [ ] Checkbox unchecked by default: `I understand this invoice will be removed from the CRM.`
- [ ] Confirm disabled and programmatically disabled until checked.
- [ ] Cancel has default focus.
- [ ] Display `Confirmation expires in 5 minutes` or live equivalent.
- [ ] Clear Cancel and exact destructive confirm label.
- [ ] Cancel changes PendingAction to CANCELLED, makes no business mutation and creates no ActionLog.
- [ ] Focus/keyboard/checkbox-label behavior is complete.

## Confirmation endpoint

Accept only:

```json
{ "pendingActionId": "...", "acknowledged": true }
```

- [ ] Use `POST /api/oubio/confirm/[pendingActionId]` for confirmation.
- [ ] Use `POST /api/oubio/cancel/[pendingActionId]` for cancellation; validate path ID and current PENDING state.

In one transaction:

1. load pending action;
2. require PENDING;
3. verify not expired;
4. parse payload and recalculate canonical hash;
5. load target and require current version = expectedVersion;
6. conditionally claim pending action to prevent replay;
7. conditionally delete exact target;
8. write DELETE ActionLog with typed before snapshot and eligibility;
9. set pending action EXECUTED and executedAt.

- [ ] Never call planner again during confirmation.
- [ ] Replay/already-used request performs no mutation.
- [ ] Expired request marks EXPIRED and renders recovery.
- [ ] If target version changed after preview: no delete, mark CANCELLED, no ActionLog, show `Record changed`; user must resubmit command for fresh preview.
- [ ] If target disappeared: safe not-found/review, no misleading receipt.
- [ ] Hash mismatch: fail closed and no mutation.

## Delete receipt

- [ ] Structured success with entity identity and meaningful deleted summary.
- [ ] ActionLog ID reference and undoAvailable true for local prototype when eligible.
- [ ] Prototype notice: local record may be restored from History; external side effects are never generally undone.
- [ ] Invalidate invoice/dashboard/account aggregates/History.
- [ ] Remove/clear pending session reference and persist action reference.

## Local restoration

- [ ] Require no current same ID and no same invoice number.
- [ ] Require Summit account still exists and log eligible.
- [ ] Restore original ID/number/business fields with version = deleted snapshot version + 1.
- [ ] Mark log REVERTED atomically and show UndoReceipt.
- [ ] Block with structured review if any condition fails.

## Tests

- Exact preview values and unchecked/disabled default.
- Cancel: no delete and zero ActionLog.
- Confirm happy path and atomic log/pending lifecycle.
- Expiry, replay, hash mismatch and missing target.
- Stale expectedVersion must not delete.
- Direct endpoint call with acknowledged false/missing rejected.
- Local restoration success and duplicate/relation failures.
- History/Canvas persistence and responsive/accessibility behavior.

## Exit gate

- [ ] Exact Scenario G works after reset.
- [ ] Every bypass/replay/stale-preview path fails closed.
- [ ] Cancel has no business/log side effect.
- [ ] Receipt and prototype-only restoration are accurate.
- [ ] Codex audits transaction, hash and expected-version logic as security-critical.

## Codex acceptance record

```text
Status: NOT REVIEWED
Scenario G evidence:
Security/transaction review:
Restoration evidence:
Defects fixed:
Commands/results:
Reviewer/date:
```
