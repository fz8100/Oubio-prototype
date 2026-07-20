# Sprint 02 — Visual System and Shared Shell Bug Report

## Independent review verdict

**NOT ACCEPTED.** The shell renders and has recognizable visual structure, but required controls are inert, the responsive/accessibility contract is not proven, and several design-system requirements are bypassed.

Review date: 2026-07-19  
Review scope: Sprint 02, shared/canonical UX rules, strict standards, reference image `crm-idea.webp`, shell/UI implementation, browser rendering, and automated checks.

## Verification evidence

- Formatting, lint, strict typecheck, unit tests, reset, and current demo verifier passed.
- Clean production build passed after removing stale `.next` artifacts.
- Existing Playwright suite passed only after a clean `.next`, but contains one Sprint 00 root-page smoke test.
- Running Playwright development mode immediately after a production build failed because Next could not resolve `.next/server/vendor-chunks` files. The documented gate order is therefore not reliably repeatable without explicit cache isolation/cleanup.
- Browser inspection at a narrow viewport found no document-level horizontal scrollbar, but workspace header actions were clipped/omitted and the workspace body rendered its invalid-document error rather than the intended empty state.

## Findings

### S02-BUG-001 — P1 — Global search is a dead control

`TopBar` renders `SearchField` without controlled state, while `SearchField` forces its value to an empty string. Typed text cannot persist and no search behavior is connected.

Impact: S02-027 and the “every visible control works or is intentionally disabled” rule fail.

### S02-BUG-002 — P1 — Workspace History is visible but inert

`app/workspace/layout.tsx` supplies neither `onHistoryClick` nor action count. `HistoryDrawer` is declared but never mounted.

Impact: the required History entry point cannot open, including by keyboard.

### S02-BUG-003 — P1 — Settings and top-bar accessibility are incomplete

The rail Settings control is a disabled native button, so it cannot receive keyboard focus to expose its explanation. The CRM top bar does not contain the required Settings affordance. Several top-bar icon controls lack the shared visible focus treatment.

### S02-BUG-004 — P1 — Mandatory responsive, accessibility, interaction, and visual tests are absent

The sole E2E test covers only `/`. There is no proof for required routes, active navigation, single-main semantics, keyboard traversal, focus/tooltip behavior, reduced motion, 1440/1920 snapshots, or 768/375 overflow/clipping.

Impact: the Sprint 02 exit gate is not met even where static markup appears plausible.

### S02-BUG-005 — P1 — Build-to-E2E verification is not deterministic

After a successful production build, `npm run test:e2e` repeatedly failed because `next dev` attempted to consume incompatible/missing production artifacts. Removing `.next` allowed the same one-test suite to pass.

Impact: the mandatory verification sequence cannot be trusted as a clean, repeatable gate.

Required correction: isolate build and E2E output directories or make the E2E command perform a safe deterministic cleanup/startup.

### S02-BUG-006 — P2 — Shell framing differs from the specified layout

`AppShell` omits the required 24–36 px outer frame and adds `max-w-[1920px]`. This reduces the gradient reveal and artificially caps the shell.

### S02-BUG-007 — P2 — Narrow workspace top bar clips required actions

The fixed 72 px rail plus non-wrapping workspace header and large horizontal padding cannot fit the required label, connection status, Open CRM, and History groups at 375 px. Browser inspection showed only part of the header content.

### S02-BUG-008 — P2 — Shell typography/localization policy is bypassed

Visible strings such as `Oubio CRM` and raw status/profile/wordmark spans bypass localization keys and semantic Typography.

### S02-BUG-009 — P2 — Required wordmark and font baseline are incomplete

The brand mark is only the letter `O`, not the specified Oubio wordmark. CSS names Geist/Inter as fallbacks, but no `next/font` or font-face loads either font, so most clients use `system-ui`.

### S02-BUG-010 — P2 — Design tokens and shared inventory are incomplete

Charts contain literal colors rather than the central CSS token source. Required `AppBackground` and shared `DataTable` contracts are absent. `Button` lacks a deliberate pressed state.

## Requirement disposition

- Satisfied: S02-001–008, S02-011–012, S02-016, S02-020, S02-022–024, S02-028, S02-030.
- Partial: S02-009–010, S02-013–014, S02-018–019, S02-021, S02-025–029.
- Missing/failing: S02-015, S02-017, reliable verification sequencing, and the required interaction/accessibility/visual suite.

## DeepSeek V4 Flash repair prompt

```text
Implement repairs for Sprint 02 only. Read AGENTS.md, the strict-code-generation standards, shared execution rules, Sprint 02, and its named canonical UX sections. Resolve every finding in docs/bugs/sprint-02-visual-shell-bug.md without implementing later business features.

Create the specified AppBackground/outer frame with deliberate desktop, tablet, and mobile behavior and no artificial shell width cap. Load Geist using the approved Next.js font mechanism. Render the complete Oubio wordmark. Move all visible and accessibility copy to localization and semantic Typography. Use the shared primitives for every interactive control, including visible focus and pressed states. Make Settings keyboard-focusable with an accessible unavailable explanation, include the required CRM affordance, make global search genuinely controlled/functional, and connect Workspace History to mounted state. Make the workspace and CRM headers preserve every required action at 375 and 768 without clipping or page overflow. Move literal chart colors to tokens and complete the named shared-component inventory. Make build followed by E2E deterministic without manual intervention. Add Playwright/component coverage for every shell route, active state, single main, keyboard traversal, focus/tooltip behavior, reduced motion, 1440/1920 visual snapshots, and 768/375 responsive behavior. Run and record every mandatory gate.
```

## Final Codex resolution addendum — 2026-07-19

Status: **RESOLVED AND ACCEPTED**

All recorded shell, navigation, History, keyboard, localization, responsive-layout, shared-primitive and visual-baseline findings were repaired. The production browser suite passes at 375, 768, 1440 and 1920 px; refreshed Workspace baselines were visually inspected. See the Sprint 02 acceptance record for implementation evidence.
