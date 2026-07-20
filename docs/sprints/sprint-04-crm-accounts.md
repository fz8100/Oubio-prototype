# Sprint 04 — CRM Accounts `/crm/accounts`

## DeepSeek instruction

Implement only the Accounts page, account APIs/mutation and affected cache refresh. Read `shared-execution-rules.md`.

## Objective

Deliver complete account discovery and polished versioned manual editing without adding Oubio action history.

## Canonical specification sections

Sections 7.2, 16.1 Account APIs, 17.2 account components, 18 and 20.

## Dependencies

Accepted Sprints 01 and 02.

## Page controls

- [ ] `S04-001` Localized title plus exact account count.
- [ ] `S04-002` Search input filters at least account name and contact email; trim/normalize safely.
- [ ] `S04-003` Chips: All, Active, At Risk, Lead, Churned.
- [ ] `S04-004` Deterministic sort control with accessible current selection.
- [ ] `S04-005` Filter/search/sort may be URL-backed or client state, but refresh behavior must be deliberate.
- [ ] `S04-006` Add Account is either fully implemented with the same quality as edit or absent. No disabled/dead placeholder.

## Accounts table exact columns

1. Account
2. Industry
3. Owner
4. Status
5. Plan
6. MRR
7. Open invoices
8. Last updated
9. Actions

- [ ] Account cell shows circular initials/avatar, name and contact email on two lines.
- [ ] Status uses labelled pill; Plan is clearly distinguishable.
- [ ] MRR uses integer cents formatter.
- [ ] Open invoices derives from database aggregate.
- [ ] Row has hover/focus; explicit Edit exists in overflow or trailing action.
- [ ] Semantic table and deliberate narrow-width overflow/card behavior.

## Account edit modal

### Layout and fields

- [ ] Desktop width 600–680 px; fits mobile viewport.
- [ ] Two-column field layout where appropriate; one column when narrow.
- [ ] Fields: Account name, Industry, Owner, Status, Plan, MRR, Primary contact name, Primary contact email.
- [ ] Version appears only as subtle `Record version N` footer detail.
- [ ] Never expose internal ID or raw record JSON in primary UI.

### Validation

- [ ] Required name, industry, owner, contact name and email.
- [ ] Status limited to Lead/Active/At Risk/Churned.
- [ ] Plan limited to Starter/Growth/Scale.
- [ ] MRR parses to a non-negative integer-cent value.
- [ ] Email format validated client-side for feedback and server-side for trust.

### Interaction

- [ ] Controlled form; retain values on recoverable error.
- [ ] Cancel makes no request.
- [ ] Save shows spinner/pending label and blocks duplicate submission.
- [ ] Success closes modal, refreshes row and shows small CRM toast.
- [ ] Failure stays open with localized recovery.
- [ ] Trap focus, Escape unless submitting, restore focus to opener.

## PATCH API and concurrency

- [ ] `PATCH /api/accounts/[id]` validates ID, body and expectedVersion.
- [ ] Use conditional `updateMany` by ID/version and require count exactly 1.
- [ ] Increment version once per successful save.
- [ ] Typed conflict leaves the newer record unchanged and offers refresh/reopen recovery.
- [ ] Manual CRM edit does not create ActionLog.
- [ ] Invalidate account list/detail, dashboard and affected invoice aggregate queries.

## States and tests

- Loading skeleton table.
- Empty search/filter state with clear filters.
- API error with retry.
- Search/status/sort combinations.
- Validation for each field.
- Successful version 1→2 and stale expected-version conflict.
- Cache invalidation updates dashboard values when relevant.
- Keyboard/focus and 1440/768/375 behavior.

## Explicit non-goals

- No account Oubio planner operations.
- No bulk edit/delete.
- No version table column.

## Exit gate

- [ ] All controls and exact columns work.
- [ ] Edit modal is complete, accessible and polished.
- [ ] Versioned mutation and conflict protection pass integration tests.
- [ ] No ActionLog is written for manual edit.
- [ ] Codex finds no dead Add Account control or stale cache.

## Codex acceptance record

```text
Status: ACCEPTED
Requirements checked: S04-001 through S04-006, exact table/modal fields, validation, conditional concurrency, cache invalidation, states, keyboard and responsive gates.
Logic/UI defects fixed: combinable URL filters, stable sorting, strict request/response validation, exact money parsing, typed conflict reload, shared toast/controls, opener focus restoration, clear recovery, and invoice cache invalidation after rename.
Commands/results: typecheck PASS; lint PASS; focused API/query tests 50/50 PASS; account production E2E 10/10 PASS, including version 1-to-2, stale conflict, no duplicate request, cache refresh and 375/768/1440 widths.
Reviewer/date: Codex / 2026-07-19
```
