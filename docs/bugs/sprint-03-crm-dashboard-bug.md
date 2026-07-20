# Sprint 03 — CRM Dashboard Bug Report

## Independent review verdict

**NOT ACCEPTED.** Live metrics and core dashboard sections render correctly, but required interactions, the MRR visual, deterministic ordering, loading fidelity, localization, and test evidence are incomplete.

Review date: 2026-07-19  
Review scope: Sprint 03 requirements, relevant canonical scenarios/UX, dashboard query and UI code, reference visual, browser DOM, and tests.

## Positive evidence

- The live query produces the expected current fixture values.
- Status overview links target invoice status filters.
- Browser inspection showed one `main` landmark and populated metrics/charts/tables after hydration.
- Formatting, lint, typecheck, unit tests, reset, verifier, and a clean production build passed.

## Findings

### S03-BUG-001 — P1 — Recent invoice rows do not open the shared edit modal

`app/crm/page.tsx` renders `RecentInvoiceTable` without `onRowClick`; the callback is optional and therefore inert. The required kebab/Edit actions are also absent.

Impact: clicking or keyboard-activating a recent invoice does nothing, so S03-014–017 and the shared Sprint 05 editing contract fail.

### S03-BUG-002 — P1 — Required MRR sparkline is missing

The MRR card supplies label, value, supporting text, and icon only. Neither `DashboardMetricGrid` nor `MetricCard` exposes or renders the specified sparkline.

### S03-BUG-003 — P1 — Period switcher is not a compliant working control

The implementation uses raw buttons and disables Last month and Last quarter. It does not provide the required shared-control behavior or usable states.

### S03-BUG-004 — P1 — Required dashboard state and interaction tests are absent

There are no tests for status navigation, loading layout, retry, row click/keyboard/modal opening, kebab isolation, or responsive visuals. The only E2E test remains the Sprint 00 `/` smoke page.

### S03-BUG-005 — P2 — Loading state does not preserve the final layout

The skeleton includes four metric placeholders and two chart placeholders, but omits Invoice Overview, Accounts Needing Attention, and Recent Invoices.

Impact: loading-to-loaded layout shifts and the sprint’s stable-layout requirement is not met.

### S03-BUG-006 — P2 — Recent invoice ordering has no deterministic tie-breaker

The dashboard query orders only by `updatedAt`. Rows with equal timestamps may change order between runs.

### S03-BUG-007 — P2 — Charts and status content bypass tokens/localization/Typography

Dashboard charts contain literal colors and currency presentation; donut and status text use raw elements and hardcoded visible labels instead of the required token, localization, and Typography layers.

### S03-BUG-008 — P2 — Reference-image fidelity is not verifiably protected

The implementation captures the broad pale-shell/card layout, but no required desktop snapshot exists to protect density, framing, spacing, hierarchy, or chart/table proportions against the supplied reference direction.

## Requirement disposition

- Satisfied: S03-001–004, S03-006–007, S03-009–012.
- Partial/failing: S03-005, S03-008, S03-013–017 and the sprint test/visual exit gate.

## DeepSeek V4 Flash repair prompt

```text
Implement repairs for Sprint 03 only. Read the required standards, shared rules, Sprint 03, and its named canonical UX/scenario sections. Resolve every item in docs/bugs/sprint-03-crm-dashboard-bug.md.

Add the specified MRR sparkline using design tokens. Replace the period selector with a localized shared primitive and implement only the period behavior explicitly required by Sprint 03; do not present inert actions. Wire Recent Invoices to the exact shared EditInvoiceDialog controller used by the invoices feature, including account options, loading, errors, keyboard row activation, and a localized kebab/Edit action that does not double-trigger the row. Add a stable secondary order to recent invoices. Make loading skeletons preserve every final dashboard section. Replace hardcoded chart colors/currency/labels and raw text with tokens, formatters, localization, and Typography. Add component/integration/E2E tests for query results, status navigation, loading/error/retry, mouse and keyboard modal opening, kebab isolation, one main landmark, and required responsive/reference visual snapshots. Keep all data live from the repository/query layer; do not hardcode dashboard metrics. Run and record all required gates.
```

## Final Codex resolution addendum — 2026-07-19

Status: **RESOLVED AND ACCEPTED**

All recorded dashboard query-ordering, live edit, period control, loading/error, chart-token, accessibility, responsive and browser-coverage findings were repaired. Deterministic dashboard unit, integration and visual browser tests pass. See the Sprint 03 acceptance record for implementation evidence.
