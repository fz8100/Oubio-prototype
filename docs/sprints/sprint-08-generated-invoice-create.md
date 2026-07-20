# Sprint 08 — Generated Invoice Form and Create Action

## DeepSeek instruction

Implement only Scenario D from intent through editable form, atomic create and receipt. Read `shared-execution-rules.md`. Add create-undo domain eligibility tests, but full Undo UI is Sprint 10.

## Objective

Demonstrate Oubio gathering structured inputs, allowing human review/editing and creating a real invoice with audit history.

## Canonical specification sections

Scenario D, FormBlock, ChangeReceipt, Sections 13.1/13.3, 14.2, 16.2 form route and 18.

## Dependencies

Accepted Sprints 01, 06 and 07.

## Exact command and planner result

`Create an invoice for Northstar Labs for $8,500 due August 15 for onboarding support.`

- [x] Intent CREATE_INVOICE_FORM.
- [x] Operation prepare_invoice_create.
- [x] Arguments accountName Northstar Labs, amountCents 850000, dueAt 2026-08-15, description `Onboarding support`.
- [x] Presentation invoice_create_form.
- [x] Deterministic parser handles exact/close punctuation and year inference from fixed demo time.

## Generated form

- [x] Server resolves live Northstar account and supplies all account select options.
- [x] Prefill Northstar, `$8,500`, Aug 15 2026, `Onboarding support`.
- [x] Default issued date to 2026-07-18 from getAppNow.
- [x] Default status Pending.
- [x] Display a real controlled editable form; the user can change every displayed value.
- [x] Required fields have labels, help/errors and correct input types.
- [x] Submit label `Create invoice`; optional secondary Cancel is functional.

## Validation

- Account ID must exist; never trust account name/ID from browser without lookup.
- Amount must parse to positive integer cents.
- Issued/due must be valid date-only values without timezone shift.
- Description required and length-limited.
- Status limited to approved enum.
- Client validation improves UX; server Zod remains authoritative.
- Preserve edited values on recoverable validation/server error.

## Form API and transaction

- [x] `POST /api/oubio/forms/invoice` accepts only editable invoice fields.
- [x] Server supplies ID, number, version, timestamps and ActionLog metadata.
- [x] Allocate max numeric suffix for `INV-2026-*` + 1 inside transaction.
- [x] First clean-reset creation is `INV-2026-1055`.
- [x] Create Invoice version 1 and CREATE ActionLog atomically.
- [x] CREATE log: beforeState null, validated afterState, versionAtExecution 1, EXECUTED, undoAvailable true.
- [x] If unique number insert conflicts, retry allocation once in a new transaction; otherwise safe Error.
- [x] Failure cannot leave invoice without log or successful log without invoice.
- [x] Prevent duplicate browser submission.

## Receipt

- [x] Replace form with ChangeReceipt operation CREATE.
- [x] Show success icon, Invoice badge, new invoice number, Northstar, amount, Pending, issue/due date and timestamp.
- [x] Show Undo and View in CRM.
- [x] View in CRM opens created invoice context.
- [x] Persist only actionLogId Canvas reference.
- [x] Invalidate invoices, dashboard, Northstar aggregates and History.

## Create undo eligibility logic

- [x] Eligible only when current created record exists and version equals versionAtExecution.
- [x] Later edit blocks automatic deletion and requires manual review.
- [x] Domain tests cover eligible, edited, already deleted and already reverted cases.
- [x] Do not expose incomplete Undo UI as working; wire it in Sprint 10.

## States/tests

- Missing/ambiguous account → registered recovery UI.
- Invalid amount/date/description → field/registered Error as appropriate.
- Number collision retry and final failure.
- Database rollback atomicity.
- Edited prefill is the payload actually stored.
- Receipt/session persistence and stale reference behavior.
- Exact end-to-end create scenario.

## Exit gate

- [x] Exact command produces correct editable prefill.
- [x] Edited values persist correctly.
- [x] Invoice and ActionLog are atomic and deterministic.
- [x] Receipt/history count/cache refresh are correct.
- [x] Codex verifies no planner/browser field bypasses server validation.

## Codex acceptance record

```text
Status: NOT REVIEWED
Form/create evidence:
Transaction review:
Defects fixed:
Commands/results:
Reviewer/date:
```
