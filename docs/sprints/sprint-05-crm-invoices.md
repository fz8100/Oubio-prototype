# Sprint 05 — CRM Invoices `/crm/invoices`

## DeepSeek instruction

Implement only the Invoices page, manual invoice mutation and affected cache refresh. Read `shared-execution-rules.md`. Preserve Scenario F setup exactly.

## Objective

Deliver complete invoice discovery/editing and the host-side manual edit that later proves Oubio blocks unsafe undo.

## Canonical specification sections

Sections 7.3, 16.1 Invoice APIs, 17.2, 18, 20 and Scenario F steps 2–4.

## Dependencies

Accepted Sprints 01 and 02; reuse dashboard table/modal integration from Sprint 03.

## Page controls

- [ ] `S05-001` Localized title and exact invoice count.
- [ ] `S05-002` Search by invoice number and account name.
- [ ] `S05-003` Status chips: All, Draft, Pending, Overdue, Paid.
- [ ] `S05-004` Read `?status=` from Dashboard status navigation and validate unsupported values.
- [ ] `S05-005` Date filter with explicit clear action and date-only behavior.
- [ ] `S05-006` Amount summary derives from filtered rows, not global/static values.
- [ ] `S05-007` Create Invoice is either connected to a complete flow (later Workspace create is acceptable) or omitted until ready; no dead button.

## Exact table columns

1. Invoice
2. Account
3. Description
4. Amount
5. Status
6. Issued
7. Due
8. Last updated
9. Actions

- [ ] Locale-aware cents and date-only formatting.
- [ ] Labelled semantic status pills.
- [ ] Row hover/focus and explicit Edit action.
- [ ] Dashboard and Invoices page use the same modal implementation.
- [ ] Semantic table and narrow-width overflow/card handling.

## Edit modal exact fields

- Invoice number: read-only.
- Account: live select.
- Description.
- Amount.
- Status.
- Issued date.
- Due date.

- [ ] Controlled form with labels/help/errors.
- [ ] Validate account exists, description required/limited, positive integer cents, allowed status and valid dates.
- [ ] Prevent timezone day shifts.
- [ ] Cancel/Save Changes, pending state and duplicate prevention.
- [ ] Retain values on recoverable error.
- [ ] Success closes, updates row and shows CRM toast.
- [ ] Subtle `Record version N` footer; no version table column.
- [ ] Dialog focus trap/Escape/restore.

## PATCH API and version behavior

- [ ] `PATCH /api/invoices/[id]` validates params/body/expectedVersion.
- [ ] Conditional update by ID/version; exactly one row; increment once.
- [ ] Typed conflict does not overwrite newer state.
- [ ] Manual CRM edit does not create Oubio ActionLog.
- [ ] Invalidate invoice list/detail, dashboard and affected account aggregates.
- [ ] `POST /api/invoices` is implemented only if the CRM Create control is active.
- [ ] Do not expose direct CRM DELETE UI; Oubio governed delete is Sprint 12.

## Mandatory Scenario F setup

After Sprint 09 later marks 1047 Paid:

1. Open `INV-2026-1047` in this modal.
2. Keep status Paid.
3. Change amount `$10,800` → `$11,250`.
4. Save with current expected version.
5. Confirm version increments again.
6. Confirm CRM displays Paid / `$11,250`.

- [ ] Add an integration/e2e fixture proving this exact edit produces a version newer than Oubio's action.

## States/tests

- Loading skeleton; empty filter/search with clear; API retry.
- Search/filter/date/amount summary combinations.
- URL status filter from dashboard.
- Field validation and stale version conflict.
- Exact Scenario F mutation.
- Cache invalidation across Dashboard, Accounts aggregates and invoice tables.
- Keyboard/focus and responsive table/modal checks.

## Exit gate

- [ ] Exact controls/columns and modal behavior work.
- [ ] Manual save increments version exactly once and no ActionLog.
- [ ] Scenario F edit is deterministic and tested.
- [ ] All affected CRM surfaces refresh.
- [ ] Codex finds no date shift, stale cache or dead Create/Delete control.

## Codex acceptance record

```text
Status: ACCEPTED
Requirements checked: S05-001 through S05-007, exact table/modal fields, date-only behavior, strict PATCH concurrency, cache consistency, states, keyboard and responsive gates.
Scenario F evidence: integration fixture simulates the Oubio Paid action at version 2, performs the manual $11,250 edit at expectedVersion 2, verifies version 3, blocks stale replay, and preserves one ActionLog; browser flow verifies the visible Paid/$11,250 state and all dependent CRM caches.
Defects fixed: shared dashboard/list dialog, accountId identity, strict runtime envelopes, real date and relationship validation, exact money parsing, canonical URL/history filters, typed conflict reload, localized shared controls, toast/focus restoration, stable sorting and full cache invalidation.
Commands/results: typecheck PASS; lint PASS; focused API/query tests 59/59 PASS; invoice production E2E 8/9 PASS followed by corrected history synchronization test PASS; complete suite scheduled again in final regression.
Reviewer/date: Codex / 2026-07-19
```
