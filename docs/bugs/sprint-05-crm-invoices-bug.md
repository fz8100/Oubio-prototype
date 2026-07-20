# Sprint 05 — CRM Invoices Bug Report

## Independent review verdict

**NOT ACCEPTED.** Invoice listing and a basic edit dialog exist, but shared-modal behavior, identity/date validation, cache consistency, typed recovery, Scenario F, and mandatory tests are missing or unsafe.

Review date: 2026-07-19

## Findings

### S05-BUG-001 — P1 — Dashboard and invoice list do not share the edit modal

The invoices page mounts `EditInvoiceDialog`; the dashboard never imports or instantiates it. Dashboard recent rows are inert.

### S05-BUG-002 — P1 — PATCH accepts invalid dates and incomplete relationships

`issuedAt` and `dueAt` are merely non-empty strings, then passed to `new Date`. The server does not enforce real date-only values, `dueAt >= issuedAt`, or account existence. Route ID is not validated and the body schema is not strict.

### S05-BUG-003 — P1 — Modal guesses account identity from a non-unique name

`InvoiceRow` omits `accountId`. The dialog reconstructs it by finding an account with the same display name.

Impact: duplicate names can select the wrong account; account-query failure can leave the edit field incorrect. Identity must never be inferred from presentation text.

### S05-BUG-004 — P1 — Invoice mutation leaves account aggregates stale

Success invalidates invoice and dashboard queries only. Changing invoice amount, status, or account changes account open-invoice aggregates, which may remain cached.

### S05-BUG-005 — P1 — Unsupported URL status can leave stale selected state

The URL synchronization effect updates state only for supported values. Navigating from a valid filter to an unsupported value can leave the prior filter active while the URL indicates something else.

### S05-BUG-006 — P1 — Money and field validation are incomplete

The dialog uses `Number`/`Math.round`, does not require a valid account selection, and does not enforce the server description limit. Neither layer reliably enforces the date relationship.

### S05-BUG-007 — P1 — Toast and typed conflict recovery are absent

Save closes immediately. No success toast exists, mutation metadata is discarded into a generic error, and there is no required refresh/reopen conflict recovery.

### S05-BUG-008 — P1 — Exact Scenario F is not implemented as a fixture test

No integration/E2E flow proves `INV-2026-1047` starts Pending/`$10,800`, is manually changed through CRM to Paid/`$11,250`, increments exactly one version, and displays the newer state. Existing tests only inspect its reset value.

### S05-BUG-009 — P1 — Mutation/cache/shared-modal/UI tests are absent

There is no coverage for PATCH validation, stale version, all dependent cache invalidations, dashboard modal reuse, URL back/forward synchronization, date-only editing, toast, focus, or responsive behavior.

### S05-BUG-010 — P1 — Nested row actions can double-trigger keyboard edit

The shared table row key handler does not exclude events originating from a nested Edit button.

### S05-BUG-011 — P2 — Date controls have the same accessible name

Both date inputs are exposed as “Date filter.” They require distinct localized From and To labels.

### S05-BUG-012 — P2 — Raw controls and hardcoded text bypass the UI policy

Date/status controls, Edit buttons, option labels, validation messages, and help copy are not consistently built from shared primitives/localization/Typography.

## Requirement disposition

- Satisfied: S05-001–003, S05-006–007, table columns, and basic edit form presence.
- Partial/failing: S05-004–005, shared dashboard modal, strict trusted validation, typed conflict recovery, toast, dependent invalidation, Scenario F, accessibility details, and required tests.

## DeepSeek V4 Flash repair prompt

```text
Implement repairs for Sprint 05 only. Read the mandatory standards, shared rules, Sprint 05, and its named canonical sections. Resolve every finding in docs/bugs/sprint-05-crm-invoices-bug.md.

Use one shared edit-invoice controller/dialog from both Dashboard Recent Invoices and the Invoices page. Include accountId in the typed invoice DTO; never infer identity from accountName. Strictly validate route ID, body, account existence, real UTC date-only values, and dueAt >= issuedAt; distinguish transport ISO strings from domain Date values. Use parseCents and enforce all client/server field limits. Canonicalize unsupported URL filters and correctly follow back/forward navigation. Give From and To distinct localized accessible labels. Preserve typed conflict data and add refresh/reopen recovery, a localized success toast, and focus restoration. Invalidate invoice lists/details, dashboard, and all affected account aggregates. Prevent nested buttons from also activating rows. Implement the exact Scenario F integration and browser fixture with one version increment and no audit action. Add validation, conflict, cache, modal-sharing, URL, keyboard/focus, and responsive tests. Run and record all required gates.
```

## Final Codex resolution addendum — 2026-07-19

Status: **RESOLVED AND ACCEPTED**

All recorded invoice validation, account identity, URL history, conflict recovery, dependent-cache invalidation, focus/toast, shared dialog and exact Scenario F findings were repaired. The isolated invoice API and browser scenarios pass. See the Sprint 05 acceptance record for implementation evidence.
