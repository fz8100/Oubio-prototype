# Sprint 04 — CRM Accounts Bug Report

## Independent review verdict

**NOT ACCEPTED.** Account listing and basic conditional update exist, but combined filtering, trust boundaries, money parsing, conflict recovery, cache consistency, feedback, and required tests are incomplete.

Review date: 2026-07-19

## Findings

### S04-BUG-001 — P1 — Search normalization and combined filters are broken

Search is sent and filtered without trimming. Selecting a status deletes the current search parameter rather than preserving a combined search/status/sort state.

Reproduction: entering `  Acme  ` does not behave as normalized `Acme`; applying a status after searching removes the search.

### S04-BUG-002 — P1 — Account mutation boundary is not strict or runtime-trusted

The route ID is not runtime-validated. The body schema is not strict and accepts unknown fields; required strings are not safely normalized against whitespace-only input. Client query/mutation code blindly casts parsed JSON to `ApiResponse<T>` instead of validating the envelope and payload.

Impact: malformed or unexpected transport data crosses both server and client boundaries without the required registered validation behavior.

### S04-BUG-003 — P1 — Account rename leaves invoice caches stale

Successful account mutation invalidates accounts and dashboard only. Invoice rows include account names, so existing invoice caches can continue showing the old name.

### S04-BUG-004 — P1 — MRR parsing violates integer-cents rules

`EditAccountDialog` uses `Number` and `Math.round`. This accepts formats such as scientific notation and silently rounds unsupported precision rather than using the shared exact `parseCents` boundary.

### S04-BUG-005 — P1 — Success toast and typed conflict recovery are missing

Save closes the dialog immediately and no toast is wired. Mutation errors are reduced to generic `Error`, discarding conflict metadata. The user receives text only, without the required refresh/reopen recovery path.

### S04-BUG-006 — P1 — Mutation, concurrency, cache, and UI tests are absent

No test proves version `1 → 2`, stale expected-version conflict, absence of `ActionLog`, invalidation of every dependent query, dialog validation, success toast, focus restoration, or responsive behavior.

### S04-BUG-007 — P1 — Shared table keyboard handler can double-invoke edit

`components/ui/Table.tsx` handles Enter/Space at the row without checking that the row itself was the event target. Activating a nested Edit button can invoke both the button and row handlers.

### S04-BUG-008 — P2 — Empty search results lack a clear recovery

The table only shows “No accounts found.” The page’s clear action is conditional on a status filter, so a search-only empty state has no direct clear-filter affordance.

### S04-BUG-009 — P2 — Controls and modal copy bypass shared UI/localization

Sort select, status buttons, Edit action, option labels, validation messages, and help text use raw controls or hardcoded strings.

### S04-BUG-010 — P2 — Sort order is not deterministic for ties

Account sorting uses one field only. Equal names or MRR values have no stable secondary key.

## Requirement disposition

- Satisfied: list foundation, expected fields, basic modal fields, and basic conditional update path.
- Partial/failing: S04-002 and material parts of S04-004–005, strict validation, combined controls, toast, typed conflict recovery, dependent cache invalidation, deterministic sorting, and the required test exit gate.

## DeepSeek V4 Flash repair prompt

```text
Implement repairs for Sprint 04 only after reading the required standards, shared rules, Sprint 04, and named canonical sections. Resolve every item in docs/bugs/sprint-04-crm-accounts-bug.md.

Normalize and trim filters at the boundary and preserve combinable search, status, and sort state in the URL/UI. Add a clear action for every filtered empty state. Runtime-validate route IDs, strict query/body schemas, API envelopes, and response payloads. Use the shared parseCents helper and reject scientific notation, excess precision, unsafe integers, negative values, and whitespace-only required fields as specified. Preserve typed ApiError conflict metadata and implement the required refresh/reopen recovery. Add a localized success toast and correct focus restoration. Invalidate account lists/details, dashboard, and all invoice caches affected by an account rename. Prevent nested controls from triggering row keyboard handlers. Add stable secondary sorting. Replace raw/hardcoded controls and copy with shared accessible primitives, localization, and Typography. Add API/integration/component/E2E tests for validation, combined filters, version increment, stale conflict, no ActionLog, dependent invalidation, toast, focus/keyboard behavior, and required widths. Run and record every gate.
```

## Final Codex resolution addendum — 2026-07-19

Status: **RESOLVED AND ACCEPTED**

All recorded account boundary validation, exact money, URL state, concurrency recovery, identity-safe payload, cache invalidation, toast/focus, accessibility and test-coverage findings were repaired. The isolated account API and browser scenarios pass. See the Sprint 04 acceptance record for implementation evidence.
