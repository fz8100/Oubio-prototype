# Sprint 03 — CRM Dashboard `/crm`

## DeepSeek instruction

Implement only the dashboard page and its shared invoice-modal launch integration. Read `shared-execution-rules.md`. Do not build Accounts/Invoices pages or Workspace features.

## Objective

Create the credible CRM overview shown during the first 12 seconds of the founder video, using live computed current data and polished static historical analytics where allowed.

## Canonical specification sections

Sections 7.1, 16.1 dashboard, 17.2 dashboard components, 18, 20 and video 0:00–0:12.

## Dependencies

Accepted Sprints 01 and 02.

## Page header

- [ ] `S03-001` Eyebrow `Revenue workspace`.
- [ ] `S03-002` Title `Good morning, Maya`.
- [ ] `S03-003` Subtitle `Here is what needs your attention across accounts and invoices.`.
- [ ] `S03-004` Right-side period switcher with `This month` selected.
- [ ] `S03-005` Period controls are shared primitives with selected, hover, focus and keyboard states.

## Four-card metric row

- [ ] `S03-006` Equal-height cards with subtle icons in tinted circles.
- [ ] `S03-007` MRR derives from Active + At Risk accounts: `$58,300` after reset.
- [ ] `S03-008` MRR includes miniature sparkline; optional comparison copy may be static `+8.4% from last month`.
- [ ] `S03-009` Outstanding derives from Pending + Overdue: `$57,850`, 9 invoices.
- [ ] `S03-010` Overdue shows 4 and `$28,250` with warning/danger semantics.
- [ ] `S03-011` Active Accounts shows 5 and supporting At Risk count 1.
- [ ] `S03-012` Status is not conveyed by color alone; money/count formatting is localized.

## 12-column dashboard grid

### Revenue Trend — 7 columns

- [ ] Six-month Recharts line chart.
- [ ] Two labelled series: invoiced and collected.
- [ ] Compact legend and restrained grid/axes.
- [ ] Historical monthly values may be static seed analytics; do not mix them with hardcoded current metrics.

### Receivables by Status — 5 columns

- [ ] Donut for Paid, Pending, Overdue and Draft.
- [ ] Legend shows count and amount for each.
- [ ] Total `$85,050` is centered or displayed immediately below without crowding.

### Invoice Overview — 8 columns

- [ ] Horizontal bars for Pending, Overdue, Paid and Draft.
- [ ] Each row shows count and amount from live database.
- [ ] Click navigates to `/crm/invoices?status=<encoded status>`.
- [ ] Navigation works by keyboard and preserves correct filter casing.

### Accounts Needing Attention — 4 columns

- [ ] Show 3–4 compact accounts based on At Risk/Lead/outstanding-receivable logic.
- [ ] Each shows name, owner, status, outstanding amount and View.
- [ ] View is functional or omitted; no dead control.

## Recent invoices

- [ ] `S03-013` Show 6–8 newest by updatedAt/defined stable ordering.
- [ ] `S03-014` Columns: invoice number, account, amount, status, due date, updated time, kebab actions.
- [ ] `S03-015` Row click opens the shared invoice edit modal shell; full mutation behavior is completed in Sprint 05.
- [ ] `S03-016` Row actions do not accidentally trigger row click twice.
- [ ] `S03-017` Semantic table headers, hover, focus and keyboard opening.

## Components

DashboardMetricGrid, RevenueTrendChart, ReceivablesDonut, InvoiceStatusOverview, AttentionAccountList and RecentInvoiceTable. Keep each focused and typed.

## Data/cache behavior

- Dashboard uses `GET /api/dashboard` through the shared query layer.
- No component-level fetch.
- Current metrics and recent records are not duplicated as constants.
- Prepare invalidation keys for later account/invoice mutations.

## Loading, empty and error states

- [ ] Skeletons preserve final card/chart/table layout.
- [ ] Error surface is localized, concise and retryable.
- [ ] Empty data remains a credible CRM page even though deterministic seed is non-empty.
- [ ] Charts have textual labels/legends accessible without relying on color.

## Visual acceptance

- Information-dense without cramped spacing.
- No heavy chart grids, neon fills or excessive shadows.
- All cards share intentional padding and title hierarchy.
- No horizontal scroll at 1440 px.
- At 768/375, cards stack and tables handle overflow without page clipping.

## Tests

- Database values map to all metric cards/status bars/donut legend.
- Status navigation URL and destination filter.
- Dashboard loading/error retry.
- Recent row keyboard/modal opening.
- Visual snapshots at recording sizes.

## Exit gate

- [ ] Four computed metrics and at least two polished charts are correct.
- [ ] Recent invoices and attention accounts are present.
- [ ] Status navigation works.
- [ ] Page clearly resembles a complete SaaS, not a scaffold/table demo.
- [ ] Codex verifies every value against `demo:verify`.

## Codex acceptance record

```text
Status: ACCEPTED
Requirements checked: S03-001 through S03-017, dashboard data/cache states, responsive layout, interaction, accessibility and visual gates.
Data discrepancies fixed: deterministic seed timestamps, stable recent-invoice tie-breaker, deterministic attention-account ordering, and complete invoice edit DTOs.
Visual defects fixed: MRR sparkline, localized shared period control, full-layout loading skeletons, tokenized chart content, and recent-invoice actions.
Commands/results: format:check PASS; lint PASS; typecheck PASS; sprint:01:verify PASS; dashboard production E2E 10/10 PASS; 1440/1920 snapshots inspected and accepted.
Reviewer/date: Codex / 2026-07-19
```
