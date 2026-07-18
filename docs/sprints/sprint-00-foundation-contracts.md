# Sprint 00 — Repository Foundation and Trusted Contracts

## DeepSeek instruction

Implement only this sprint. Read `shared-execution-rules.md` first. Do not build CRM or Workspace feature pages beyond the smallest localized smoke page needed to prove the foundation.

## Objective

Create a strict, compilable Next.js foundation with all trusted contracts, shared primitives and verification tools needed by later sprints.

## Canonical specification sections

Sections 0–4, 5.2–5.5, 9, 16.3–16.4, 17, 20, 26–29.

## Dependencies

None.

## Deliverables

- Next.js App Router + strict TypeScript + Tailwind repository on `main`.
- Typed environment, API, planner, Canvas and snapshot contracts.
- Shared localization and UI primitive baseline.
- Unit/e2e tooling and npm quality scripts.

## Technology choices

- Framework: Next.js App Router and TypeScript.
- Styling: Tailwind CSS and CSS variables.
- UI: refined Radix/shadcn primitives.
- Icons: Lucide React.
- Charts: Recharts.
- Data: Prisma + SQLite, installed now and implemented in Sprint 01.
- Validation: Zod.
- Dates: date-fns plus project UTC/date-only helpers.
- Server state: select one typed approach now; TanStack Query is preferred. Do not add RTK Query.
- Localization: select one namespaced `t()` implementation; `next-intl` or a small typed equivalent is acceptable. Do not mix systems.
- Tests: Vitest or equivalent plus Playwright/equivalent browser testing.

## Repository setup checklist

- [ ] `S00-001` Confirm remote repository is `fz8100/Oubio-prototype` and intended branch is `main`; do not push without owner authorization.
- [ ] `S00-002` Scaffold one Next.js repository with App Router and no separate Express application.
- [ ] `S00-003` Enable strict TypeScript and rules preventing `any`.
- [ ] `S00-004` Configure formatting, lint, typecheck and authored-source file-size checks.
- [ ] `S00-005` Install required packages without unnecessary alternative libraries.
- [ ] `S00-006` Add `.env.example` with placeholders only.
- [ ] `S00-007` Ignore `.env*` secrets, `dev.db`, generated test artifacts and local caches appropriately.
- [ ] `S00-008` Add scripts: `format:check`, `lint`, `typecheck`, `test`, `test:e2e`, `build`, `demo:reset`, `demo:verify`.
- [ ] `S00-009` Stub reset/verify scripts with an explicit not-yet-implemented failure if necessary; never make placeholder scripts return false success.

Use the canonical organization: `app` routes/API handlers; `components/shell`, `components/crm`, `components/workspace`, `components/canvas`, `components/ui`; `lib/planner`, `lib/canvas`, `lib/execution`, `lib/queries`; `prisma`; `scripts`; `docs`. Route handlers remain thin and authored files stay below 300 lines.

## Environment contract

- [ ] `S00-010` Parse environment once in a server-only module with Zod.
- [ ] `S00-011` Support `DATABASE_URL` defaulting to the documented SQLite URL through safe configuration.
- [ ] `S00-012` Parse boolean `DEMO_MODE` and `FOUNDER_SANDBOX` correctly from strings.
- [ ] `S00-013` Parse `DEMO_NOW`; required demo default is `2026-07-18T12:00:00.000Z`.
- [ ] `S00-014` Support optional planner provider, model and API key without exposing them to client bundles.
- [ ] `S00-015` Require server-only `DEMO_RESET_TOKEN` only when the protected hosted reset is enabled.
- [ ] `S00-016` Invalid configuration fails at startup with a safe developer-facing message, not silent fallback.

## API and error contracts

Implement:

```ts
type ApiResponse<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string; recovery?: string } };
```

- [ ] `S00-017` Define stable application error codes for validation, not found, ambiguity, conflict, expired, already used, unsupported, planner invalid and internal failure.
- [ ] `S00-018` Keep internal error details separate from localized user-safe messages.
- [ ] `S00-019` Add helpers that produce consistent HTTP status plus ApiResponse without leaking stack traces.

## Planner contract

- [ ] `S00-020` Define exact PlannerResult variants for QUERY_INVOICES, COMPARE_INVOICES, CREATE_INVOICE_FORM, UPDATE_INVOICE, DELETE_INVOICE, UNDO and UNKNOWN.
- [ ] `S00-021` Include only approved operations, arguments, presentationKey and humanReadable values from the canonical union.
- [ ] `S00-022` Represent all monetary planner arguments in integer cents.
- [ ] `S00-023` Validate with a Zod discriminated union and reject extra/unapproved operations.
- [ ] `S00-024` Document that the client cannot submit PlannerResult as trusted `/run` input.

Exact planner variant checklist:

- [ ] QUERY_INVOICES → `list_invoices`; optional status Draft/Pending/Overdue/Paid, minimumAmountCents and accountName; presentation invoice_list or invoice_status_summary.
- [ ] COMPARE_INVOICES → `compare_invoice_statuses`; statuses array limited to approved invoice statuses; presentation invoice_comparison.
- [ ] CREATE_INVOICE_FORM → `prepare_invoice_create`; optional accountName, amountCents, dueAt and description; presentation invoice_create_form.
- [ ] UPDATE_INVOICE → `update_invoice`; required invoiceNumber; changes may contain amountCents, status, dueAt or description; presentation invoice_action_receipt.
- [ ] DELETE_INVOICE → `prepare_invoice_delete`; required invoiceNumber; presentation invoice_delete_confirmation.
- [ ] UNDO → `undo_last` or `undo_action`; optional actionLogId; presentation undo_result.
- [ ] UNKNOWN → `none`; empty arguments; presentation unsupported.
- [ ] Every variant includes a humanReadable label but it never proves execution.

## Canvas contract

- [ ] `S00-025` Define CanvasDocument fields: id, requestLabel, title, optional subtitle, status, blocks and generatedAt.
- [ ] `S00-026` Define statuses READY, AWAITING_INPUT, AWAITING_CONFIRMATION, SUCCESS, REVIEW_REQUIRED and ERROR.
- [ ] `S00-027` Define exact registered blocks: metric_grid, data_table, chart, form, change_receipt, delete_receipt, delete_confirmation, manual_review, undo_receipt, empty_state, unsupported and error.
- [ ] `S00-028` Include all block fields and closed enum values from specification Section 9.3.
- [ ] `S00-029` Data table includes optional activeFilters and clearFiltersLabel.
- [ ] `S00-030` Chart includes summary for labelled computed insight.
- [ ] `S00-031` Form operation is limited to create_invoice and supported field types.
- [ ] `S00-032` Validate the full CanvasDocument recursively with Zod.
- [ ] `S00-033` Add exhaustive compile-time handling so a new block cannot be silently ignored.

Exact block contract checklist:

- [ ] `metric_grid`: id, columns 2/3/4, metrics containing label, value, optional supportingText, approved semantic and approved icon.
- [ ] `data_table`: id, optional title/subtitle, columns with key/label/align/format, rows, emptyMessage, optional activeFilters/clearFiltersLabel/footer.
- [ ] `chart`: id, title/subtitle, donut/bar/line, data, categoryKey, series key/label/semantic, optional summary.
- [ ] `form`: id, title/description, operation create_invoice, fields with name/label/type/required/value/options/help, submitLabel and optional secondaryLabel.
- [ ] `change_receipt`: id, success semantic, CREATE/UPDATE operation, title, entity type/label, before/after fields, metadata, actionLogId and undoAvailable.
- [ ] `delete_confirmation`: id, pendingActionId, title/warning, entity type/label, summary fields, acknowledgement/confirm/cancel labels and expiresAt.
- [ ] `manual_review`: id, title/explanation, entity type/label, action timestamp, expected/current versions, before/after/current comparisons and changedAfterAction fields.
- [ ] `undo_receipt`: id, title, entity type/label, restored fields, actionLogId, restoredVersion and restoredAt.
- [ ] `delete_receipt`: id, title, entity type/label, summary, actionLogId, undoAvailable and prototypeNotice.
- [ ] `empty_state`: id, title, description and task cards with label/description/icon/command.
- [ ] `unsupported`: id, title, explanation, examples and recoveryLabel.
- [ ] `error`: id, code, title, explanation, recoveryLabel and retryable.

## Snapshot, money and date contracts

- [ ] `S00-034` Define versioned Account and Invoice mutable-business-field snapshot schemas.
- [ ] `S00-035` Exclude database-managed fields from update restore payloads.
- [ ] `S00-036` Create integer-cents parsing/formatting utilities with invalid-input tests.
- [ ] `S00-037` Create date-only parse/serialize/format utilities that cannot shift calendar day by timezone.
- [ ] `S00-038` Implement `getAppNow()`: fixed DEMO_NOW when DEMO_MODE=true, real time otherwise.
- [ ] `S00-039` Implement UTC start-of-month/next-month helpers.
- [ ] `S00-040` Define due-within-14-days calendar semantics exactly as the canonical spec.

## Localization and shared primitives

- [ ] `S00-041` Create English namespaces: common, navigation, crmDashboard, accounts, invoices, workspace, canvas, history, errors and demo.
- [ ] `S00-042` Create semantic Typography with visual variants and `as`/equivalent element selection.
- [ ] `S00-043` Create/refine Button, Input, Select, Checkbox, Card, Dialog, Tooltip, Tabs, Table, Badge, Toast and Spinner.
- [ ] `S00-044` Primitives expose accessible labels, focus, disabled, loading and error treatment.
- [ ] `S00-045` Smoke page renders only through localization/Typography/shared primitives.

## Tests

- [ ] Environment valid/invalid cases.
- [ ] Planner accepts every valid variant and rejects malformed/extra operations.
- [ ] Canvas accepts every valid block fixture and rejects unknown types/fields.
- [ ] Snapshot schemas reject database-managed or malformed values.
- [ ] Money preserves 0 and integer cents and rejects invalid currency.
- [ ] Demo clock and UTC month boundaries are deterministic.
- [ ] Localization missing-key behavior is visible in development and does not silently ship raw keys.

## Explicit non-goals

- No Prisma business models/migration yet.
- No final design shell.
- No CRM or Workspace feature page.
- No LLM call.
- No fake successful reset/verify behavior.

## Exit gate

- [ ] Strict typecheck, lint, unit tests and build pass.
- [ ] No `any`, hardcoded visible copy or source file over 300 lines.
- [ ] Every contract fixture is validated at runtime.
- [ ] Codex review finds no trust-boundary gap.

## Codex acceptance record

```text
Status: NOT REVIEWED
Requirements checked:
Defects fixed:
Commands/results:
Residual risks:
Reviewer/date:
```
