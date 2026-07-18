# Sprint 09 — Invoice Update, Change Receipt and History

## DeepSeek instruction

Implement only Scenario E, update transaction, receipt and full History browsing/reconstruction. Read `shared-execution-rules.md`. Undo execution is Sprint 10.

## Objective

Show deterministic real work with a visual diff and persistent, inspectable audit history.

## Canonical specification sections

Scenario E, ChangeReceipt, Sections 13.1–13.3, 15, 16.2 action/history routes, 18 and 19.2–19.3.

## Dependencies

Accepted Sprints 01, 05 and 06.

## Exact update command

`Mark invoice INV-2026-1047 as paid.`

- [ ] Planner: UPDATE_INVOICE, update_invoice, invoiceNumber 1047, changes status Paid, invoice_action_receipt.
- [ ] Preserve/validate exact invoice-number format.
- [ ] Resolve current invoice server-side immediately before action.
- [ ] Reject not found, ambiguity, invalid status and no-op update with registered UI.

## Atomic update

Inside one Prisma transaction:

1. read invoice and expected version;
2. conditional updateMany by ID/version;
3. require count 1;
4. reread new row;
5. write ActionLog with validated snapshots and post-action version;
6. return receipt DTO.

- [ ] Clean reset changes Pending/version 1 → Paid/version 2.
- [ ] Log UPDATE, Invoice, target ID/label, original command, before/after, versionAtExecution 2, EXECUTED, undoAvailable true.
- [ ] Conflict before execution leaves record/log unchanged.
- [ ] Snapshot contains only approved business fields and is server-only.

## Change receipt exact content

- Success icon and Invoice badge.
- Invoice `INV-2026-1047`, account Nova Retail.
- Status `Pending → Paid`.
- Amount `$10,800` and due Jul 22 2026 as context.
- Timestamp, Undo and View in CRM.
- Optional updated invoice row beneath receipt for visual proof.

- [ ] Persist action reference only.
- [ ] Invalidate invoice/detail/dashboard/account aggregates/History.
- [ ] Briefly tint affected row green-soft, animate pill and normalize after 1.2 s.

## History button/drawer

- [ ] Clock/rotate icon, `History`, count of persisted actions since reset.
- [ ] Count survives refresh because it comes from ActionLog.
- [ ] Drawer width 420–460 px desktop; right slide 200–240 ms; restrained backdrop.
- [ ] Close control and Escape; trap/restore focus.
- [ ] Header `Action history`; subtitle `Review and undo Oubio changes`.
- [ ] Tabs All, Executed, Undone, Review required.

## History item

- Semantic action icon.
- Human-readable action, entity type/label, timestamp, status badge and compact diff.
- Disclosure/details.
- Undo control only when eligible; may be wired to Sprint 10 with explicit temporary non-active state, never false functionality.
- View in Canvas.
- Disabled-state explanation when unavailable.

Expanded details may show original request, affected fields, action timestamp, before/after, shortened action ID, execution version and undo status. Never raw JSON.

## History APIs

- [ ] `GET /api/oubio/history` returns newest-first typed display DTOs, not raw rows/snapshots.
- [ ] `GET /api/oubio/actions/[actionLogId]/surface` validates ID/state and deterministically rebuilds receipt.
- [ ] View in Canvas closes drawer and replaces current Canvas.
- [ ] History remains available regardless of current document.
- [ ] Loading/empty/error/retry states do not destroy current Canvas.

## Tests

- Exact update and version/log values.
- Conditional conflict atomicity.
- Receipt exact diff/context.
- Cache invalidation and row highlight.
- History ordering/tabs/details/count.
- No raw snapshot in API/UI.
- Route/refresh reconstruction from session action reference.
- Drawer keyboard/focus/reduced motion.

## Exit gate

- [ ] Scenario E changes real CRM data and writes exactly one log.
- [ ] Receipt is complete and reconstructable.
- [ ] History browsing/details/View in Canvas work.
- [ ] No snapshot/internal JSON leak or unsafe update path.
- [ ] Codex verifies transaction and version logic directly.

## Codex acceptance record

```text
Status: NOT REVIEWED
Scenario E evidence:
Transaction/history review:
Defects fixed:
Commands/results:
Reviewer/date:
```
