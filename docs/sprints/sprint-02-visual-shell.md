# Sprint 02 — Visual System and Shared Application Shell

## DeepSeek instruction

Implement only the visual foundation and shared shell. Read `shared-execution-rules.md`. Do not fill pages with final dashboard/account/invoice/workspace features.

## Objective

Create the premium, bright, credible B2B SaaS frame that all routes share and calibrate it against the written UX specification and supplied visual reference.

## Canonical specification sections

Sections 3, 4, 7–8 visual principles, 17.1, 19.4 and 20.

## Dependencies

Sprint 00 primitives/localization. Sprint 01 may proceed independently but must be accepted before data-bound pages.

## Exact design tokens

- [ ] `S02-001` Page gradient: `#f8b47a` → `#eef2f7` → `#72b7ee`.
- [ ] `S02-002` App/surfaces: app `#f6f8fb`, white surface, subtle `#f9fafc`, selected `#edf4ff`.
- [ ] `S02-003` Text: primary `#111827`, secondary `#5f6b7a`, tertiary `#8d98a7`.
- [ ] `S02-004` Borders: `#e4e9f0`, strong `#d4dbe5`.
- [ ] `S02-005` Accent: `#12282d`, hover `#1b3b42`, soft `#e9f0f1`.
- [ ] `S02-006` Semantic pairs: blue `#3d8bfd` / `#e9f2ff`; green `#1fa76f` / `#e8f8f1`; orange `#f58a32` / `#fff1e5`; red `#d9485f` / `#fdecef`; violet `#7c5cff` / `#f0edff`; yellow `#d89d20` / `#fff7de`.
- [ ] `S02-007` Radii: 10, 16, 22 and 28 px.
- [ ] `S02-008` Shell shadow `0 28px 70px rgba(36,57,76,.18)` and popover shadow `0 18px 45px rgba(34,48,65,.16)`.
- [ ] `S02-009` Keep tokens in one CSS source; no scattered competing literals.

## Typography

- [ ] `S02-010` Use Geist or Inter consistently.
- [ ] `S02-011` Page title 32–38 px medium; section 18–22; card 15–17; body/table 14; labels 12–13; metrics 28–34.
- [ ] `S02-012` Avoid extra-bold headings; use spacing/hierarchy.
- [ ] `S02-013` Render all copy via localized semantic Typography.

## Page frame

- [ ] `S02-014` Soft gradient remains visible outside the shell.
- [ ] `S02-015` Desktop outer padding 24–36 px.
- [ ] `S02-016` Shell radius 28 px and minimum height `calc(100vh - 48px)`.
- [ ] `S02-017` Use all available desktop width; no artificial max width on shell.
- [ ] `S02-018` No horizontal page scroll at 1440 px.
- [ ] `S02-019` Optimize 1440×900 and 1920×1080; gracefully handle 768/375.

## Icon navigation rail

- [ ] `S02-020` Width 68–76 px; no expanded text sidebar.
- [ ] `S02-021` Oubio wordmark at top.
- [ ] `S02-022` Items in order: Overview, Accounts, Invoices, Oubio Workspace; Settings near bottom.
- [ ] `S02-023` Correct routes: `/crm`, `/crm/accounts`, `/crm/invoices`, `/workspace`.
- [ ] `S02-024` Active item uses dark circular/rounded-square treatment.
- [ ] `S02-025` Every icon has localized tooltip and accessible name.
- [ ] `S02-026` Generous vertical spacing, visible hover/focus/pressed states.

## Shared top bars

- [ ] `S02-027` CRM variant supports context/breadcrumb, global search, help/settings/notification and user profile.
- [ ] `S02-028` Demo profile is `Maya Chen — Revenue Operations`.
- [ ] `S02-029` Workspace variant supports label/status, Open CRM and History but no global search.
- [ ] `S02-030` Top bars preserve enough whitespace for page hierarchy.

## Shared components

- [ ] AppBackground, AppShell, IconSidebar, TopBar and PageHeader.
- [ ] SearchField, StatusBadge, MetricCard, DataTable, EmptyState and Toast.
- [ ] Components stay focused, typed, localized and below 300 lines.

## Visual character audit

- Original local reference for visual QA: `C:\Users\faiza\Downloads\crm-examples\fav\crm-idea.webp`. If the file is unavailable in another environment, use the exact written tokens/requirements and do not invent a replacement. Do not commit the reference image unless the owner authorizes copying it into the repository.
- White/off-white cards, subtle borders, generous spacing, meaningful shadows, large controlled corners.
- Clean charts and dark primary accent with restrained semantic color.
- No glassmorphism everywhere, neon card gradients, dark chat panels, AI sparkle decoration, assistant avatar, speech bubbles, excessive glow or default unrefined shadcn styling.
- Reference image informs framing/card density only; do not copy its project-management content.

## Interaction/accessibility tests

- Navigation by keyboard and mouse.
- Correct active state on every required route.
- Tooltip/focus visibility.
- One `main` landmark and correct nav/header semantics.
- 1440/1920 visual snapshots plus 768/375 overflow checks.
- Reduced-motion baseline.

## Explicit non-goals

- No final page metrics, charts, tables or Workspace Canvas behavior.
- Settings remains visual-only and must not imply working configuration.

## Exit gate

- [ ] Shell matches specified tokens, sizes and visual character.
- [ ] All routes render inside one consistent host application.
- [ ] Keyboard/focus/responsive checks pass.
- [ ] No prohibited visual/chat patterns exist.

## Codex acceptance record

```text
Status: ACCEPTED
Requirements checked: S02-001 through S02-030, shared component inventory, route/active-state semantics, keyboard tooltips, unavailable controls, History dialog behavior, reduced motion, responsive widths, and visual baselines.
Defects fixed: Functional global-search submission; mounted accessible History drawer with focus trap/restoration; explicit unavailable Help/Notifications/Settings behavior; 44px controls; complete wordmark/font usage; AppBackground and DataTable inventory; uncapped responsive frame; centralized chart colors; production-mode E2E isolation; deterministic semantic locators and 1440/1920 screenshots.
Commands/results: format:check PASS; lint PASS; typecheck PASS; focused component tests PASS (21/21); production Playwright suite PASS (17/17); 375/768/1440/1920 overflow and required-action checks PASS; 1440/1920 screenshots generated and repeat-verified.
Visual comparison notes: Matches the reference's orange-to-blue framing, bright rounded host shell, narrow icon rail, restrained borders/shadows, generous whitespace, and dark selected navigation treatment while preserving the Oubio Workspace content model.
Reviewer/date: Codex / 2026-07-19
```
