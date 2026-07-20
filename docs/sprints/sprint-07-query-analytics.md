# Sprint 07 — Live Query and Analytical Scenarios A–C

## DeepSeek instruction

Implement only deterministic request parsing, trusted query execution and Scenarios A–C. Read `shared-execution-rules.md`.

## Objective

Prove that natural-language intent produces different working interfaces over live CRM data without requiring an LLM key.

## Canonical specification sections

Scenarios A–C, Sections 9, 11 query limits, 12 composers, 16.2/16.4, 21 query errors and 22.

## Dependencies

Accepted Sprints 01 and 06.

## `/api/oubio/run` trust path

- [x] `S07-001` Accept only validated `{ request: string }`.
- [x] `S07-002` Trim, normalize and enforce sensible non-empty/length limit.
- [x] `S07-003` In DEMO_MODE, use small explicit recognizers before optional planner fallback.
- [x] `S07-004` Validate PlannerResult, execute server query and select deterministic composer.
- [x] `S07-005` Server computes all counts, sums, windows and percentages.
- [x] `S07-006` Validate CanvasDocument before returning typed envelope.
- [x] `S07-007` Query flows write no ActionLog/PendingAction.

## Deterministic recognizers

- Normalize case/whitespace and common currency punctuation.
- Recognize known status wording and exact seeded invoice format.
- Do not create a general NLP engine.
- If unmatched and no planner: registered Unsupported with supported examples.

## Scenario A — Pending invoices

Command: `How many invoices are pending?`

- [x] Planner: QUERY_INVOICES, list_invoices, status Pending, invoice_status_summary, `Show pending invoices`.
- [x] Title `Pending invoices`.
- [x] Subtitle summarizes count 5 and `$29,600`.
- [x] Three metrics: Pending invoices 5; Pending amount `$29,600`; Due within 14 days 4 / `$27,750`.
- [x] Filtered Pending table with exact five records and `$29,600` footer.
- [x] Current database/clock values only; no primary paragraph.

## Scenario B — Overdue above threshold

Command: `Show overdue invoices above $5,000.`

- [x] Apply strict `>` 500000 cents, not `>=`.
- [x] Active filters `Overdue`, `Amount > $5,000`.
- [x] Metrics count 2 and total `$21,450`.
- [x] Table contains only 1043 Harbor `$15,200` and 1054 Nova `$6,250` after reset.
- [x] `$4,500` 1049 is excluded.
- [x] Clear Filters is compact, functional and deterministic; it returns a supported broader invoice surface.
- [x] No text-only answer.

## Scenario C — Paid versus overdue this month

Command: `Compare paid and overdue invoices this month.`

- [x] Planner: COMPARE_INVOICES, compare_invoice_statuses, statuses Paid/Overdue, invoice_comparison.
- [x] “This month” uses issuedAt within July 2026 UTC boundaries from getAppNow.
- [x] Paid 1 / `$5,600`; Overdue 2 / `$19,700`; July total `$56,800`.
- [x] Two or three metric cards.
- [x] Polished bar or donut comparison for amount/count.
- [x] Compact breakdown table below chart.
- [x] `chart.summary` renders labelled `Computed insight`.
- [x] Compute overdue share and display 34.7% rounded; never hardcode percentage.

## Required composers

- `composePendingInvoiceSurface`
- `composeFilteredInvoiceSurface`
- `composeInvoiceComparisonSurface`
- `composeUnsupportedSurface`
- `composeErrorSurface`

Composers accept trusted query/domain DTOs, not raw model output or Prisma rows. Unit-test exact document shapes and values.

## Loading and error states

- Planning stage label truthful for each scenario.
- Empty filter result retains filters and offers clear/recovery.
- Invalid amount/date produces registered Error with correction guidance.
- Malformed planner output produces Unsupported or one repair retry only when LLM exists.
- Database/API failure produces safe Error with Retry.
- Unsupported request never claims execution.

## State/cache

- Query every scenario from live database on run.
- New command replaces old Canvas after transition.
- Queries do not persist in sessionStorage or History.
- Input becomes usable after result/failure.

## Tests

- Parser exact and semantically close variants.
- All exact totals/records and strict threshold.
- UTC month and fixed date window.
- Composer snapshots/schema validation.
- No ActionLog after queries.
- E2E commands from empty state through rendered UI.
- No LLM key required in DEMO_MODE.

## Exit gate

- [x] All three commands render visibly task-specific UIs with exact data.
- [x] No supported query is prose-first.
- [x] Loading/empty/unsupported/failure states work.
- [x] `demo:verify`, focused tests, typecheck and build pass.

## Codex acceptance record

```text
Status: ACCEPTED
Scenario A evidence: Runtime route and browser assertions prove 5 pending invoices, $29,600 total, due-window metrics, exact table rows and no query audit writes.
Scenario B evidence: Runtime route and browser assertions prove strict > $5,000 filtering, exact 1043/1054 records, $21,450 total, empty results and functional broader Clear Filters recovery.
Scenario C evidence: Runtime route and browser assertions prove July 2026 UTC selection, 1 / $5,600 paid, 2 / $19,700 overdue, $56,800 monthly total and computed 34.7% insight.
Defects fixed: Exact shared request boundary; safe threshold parsing; configured validated planner path and /plan route; error/retry and clear-filter integration; currency chart formatting; dynamic clock-based month/canvas identity; localization; comprehensive isolated E2E coverage.
Commands/results: format, lint and strict typecheck passed; Vitest 20 files / 240 tests passed; Sprint 01 clean bootstrap and repeat reset passed; demo:verify passed; production build passed; Playwright 58 / 58 passed with visually verified 1440/1920 baselines.
Reviewer/date: Codex / 2026-07-19
```
