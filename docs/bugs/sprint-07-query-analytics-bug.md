# Sprint 07 — Query and Analytics Scenarios Bug Report

## Independent review verdict

**NOT ACCEPTED.** Scenario A–C database totals are correct in focused tests, but the request boundary, invalid-money behavior, non-demo planning path, browser error recovery, Clear Filters, chart presentation, and end-to-end proof are incomplete.

Review date: 2026-07-19

## Positive evidence

- Live query tests confirm Scenario A: five invoices/`$29,600`, refined to four/`$27,750`.
- Live query tests confirm Scenario B: two invoices/`$21,450` with strict `>` semantics.
- Live query tests confirm Scenario C: Acme `1/$5,600` and `2/$19,700`, July total `$56,800`, contribution `34.7%`.
- Query/run code does not create `ActionLog` or `PendingAction` rows.
- Composed documents are schema-validated.

## Findings

### S07-BUG-001 — P1 — `/api/oubio/run` request schema is not exact

The Zod object is non-strict, so extra fields are accepted. Minimum length is checked before trimming, so whitespace-only requests pass and become Unsupported instead of a validation Error.

### S07-BUG-002 — P1 — Required non-demo planner path is not implemented

The planner calls `parseDemoCommand` whether `DEMO_MODE` is true or false. There is no `/api/oubio/plan` route and no shared planner/fallback service.

Impact: canonical DEMO_MODE=false behavior does not use a configured LLM, and the required shared planning architecture is absent.

### S07-BUG-003 — P1 — Malformed thresholds execute as `$5,000`

The amount extractor is permissive and the recognizer defaults a missing amount to `500000`. Example: `Show overdue invoices above bananas` becomes a valid query above `$5,000`. Decimal tails can be truncated and unsafe integers accepted.

Impact: invalid user intent is silently changed into a different live database query.

### S07-BUG-004 — P1 — API/browser failure and Retry flow are broken

The route emits an error envelope, but the UI resets every non-OK, parsing, or fetch failure to the invalid initial document. The input has already been erased and no retry callback is supplied.

### S07-BUG-005 — P1 — Scenario B Clear Filters is inert

The composer emits a clear label, but `DataTableSurface` has no callback and its button has no handler. The user cannot return to the deterministic broader invoice result.

### S07-BUG-006 — P1 — Required API/browser end-to-end suite is absent

There are no route tests for exact/close/whitespace/extra-field/malformed/database-failure inputs, no proof that `/run` leaves audit tables empty, no renderer browser tests, and no E2E execution of Scenarios A–C, refinement, clear, empty, unsupported, or retry. The only Playwright test covers `/`.

### S07-BUG-007 — P2 — Scenario C chart exposes raw cents

The composer correctly supplies integer cents, but Recharts uses raw Y-axis/default tooltip values. Users see values such as `560,000` rather than `$5,600`.

### S07-BUG-008 — P2 — “This month” copy is hardcoded to July 2026

Queries correctly derive their range from `getAppNow`, but composer titles/subtitles hardcode July. Outside the fixed demo clock the displayed month can disagree with the data.

### S07-BUG-009 — P2 — Composer/API copy bypasses localization

Substantial user-visible and error/example copy in composers and the route is hardcoded rather than resolved through localization at the rendering/application boundary.

### S07-BUG-010 — P2 — Generated document identity/time is nondeterministic

Composers use `Date.now()`/module state for IDs and `new Date()` for `generatedAt` rather than the application clock. This weakens fixture determinism and can make repeated demo documents differ despite identical database state.

## Requirement disposition

- Satisfied at isolated query/composer level: live A–C values, strict `>` in the database query, UTC current-month calculation, no query audit writes, schema validation of composed output.
- Partial/failing: S07-001–004 boundaries/planner, malformed amount handling, client failure/retry, functional clear/refinement UX, currency chart formatting, dynamic month copy, localization, determinism, and the complete exit-gate test suite.

## DeepSeek V4 Flash repair prompt

```text
Implement repairs for Sprint 07 only. Read AGENTS.md, strict-code-generation standards, shared execution rules, Sprint 07, and its named canonical sections. Resolve every finding in docs/bugs/sprint-07-query-analytics-bug.md while preserving the already correct live Scenario A–C totals.

Make PlanRequest a strict schema that trims/preprocesses before nonempty and maximum-length validation. Implement one shared planning service: explicit deterministic demo recognizers first, optional one-time validated LLM fallback where configured, and configured LLM behavior when DEMO_MODE=false; expose the required /api/oubio/plan path without duplicating logic. Parse thresholds into safe integer cents with the shared money boundary and return registered validation Errors for missing, malformed, fractional-policy-invalid, negative, or unsafe values—never substitute $5,000. Route workspace requests through the runtime-validated client layer; preserve failed input, render a safe Error, provide functional Retry, and prevent duplicates. Make Scenario B Clear Filters execute the deterministic broader invoice surface. Format chart axes/tooltips from cents. Derive month labels from getAppNow and localize all visible/a11y/error/example copy. Use the application clock and deterministic IDs where the specification requires stable demo documents. Add API integration tests for exact, close, whitespace, extra field, malformed amount, unsupported, database failure, envelope validation, and no ActionLog/PendingAction writes. Add E2E tests for A–C, refinement, clear, empty, unsupported, retry, keyboard, and required widths. Run and record every mandatory gate.
```

## Codex resolution addendum — 2026-07-19

Status: **RESOLVED AND ACCEPTED**

All S07-BUG-001 through S07-BUG-010 findings were repaired and revalidated against the Sprint 07 requirements. The shared strict request boundary, safe money parser, deterministic recognizers, optional validated planner adapter, `/plan` diagnostics route, live query execution, localized deterministic composers, failure/retry behavior, functional filter clearing, currency-formatted charts and isolated browser coverage are implemented.

Final evidence: formatting, lint, strict TypeScript, 240 Vitest tests, clean-bootstrap/repeat-reset verification, exact `demo:verify`, optimized production build and all 58 Playwright tests passed. The refreshed 1440 px and 1920 px Workspace baselines were visually inspected.
