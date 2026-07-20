# Sprint 06 — Workspace and Canvas Bug Report

## Independent review verdict

**NOT ACCEPTED — P0 user-visible failure.** The initial `/workspace` document is invalid under the application’s own schema, so the prototype’s primary entry point renders an error instead of the required task cards. Several required Canvas blocks and workspace behaviors are also missing.

Review date: 2026-07-19  
Review scope: Sprint 06, Canvas contracts and all 12 registered block types, workspace shell/dock/history/persistence, browser state at desktop/narrow widths, accessibility, motion, and tests.

## Verification evidence

- Browser reproduction at `/workspace`: visible `Invalid document`, `DOCUMENT_INVALID`, “The Canvas document failed validation,” and Retry instead of the empty-state task cards.
- Direct schema reproduction: `EMPTY_DOC.requestLabel` is `""`, while `CanvasDocumentSchema` requires at least one character.
- Source anti-chat scan passed: no forbidden chat/assistant/copilot/conversation framing.
- Canvas Zod object schemas are strict.
- No authored TypeScript/TSX file exceeds 300 lines.
- Focused Canvas/parser/composer/query tests passed, but no renderer DOM fixtures exist.

## Findings

### S06-BUG-001 — P0 — Initial workspace document fails schema validation

`app/workspace/page.tsx` creates `EMPTY_DOC` with an empty `requestLabel`; `lib/canvas/schema.ts` requires `.min(1)`. `CanvasRenderer` validates the document and correctly rejects it.

Impact: the core founder-demo entry is broken before any command is run, and the required empty state/task cards never appear.

### S06-BUG-002 — P1 — Two registered Canvas block types render blank placeholders

`CanvasRenderer` returns empty `<div />` elements for `undo_receipt` and `delete_receipt`. Required `UndoReceiptSurface` and `DeleteReceiptSurface` components do not exist.

Impact: the required exhaustive 12-discriminant renderer contract is false; schema-only tests conceal the blank UI.

### S06-BUG-003 — P1 — History entry point, shell, and accessibility are incomplete

The layout supplies no history click handler/count; `HistoryDrawer` is never mounted; `HistoryItem` and `HistoryDetails` shells are absent. The existing drawer lacks dialog semantics, Escape behavior, focus trapping, and focus restoration.

### S06-BUG-004 — P1 — Command flow loses input, permits duplicates, and mishandles failures

The dock clears input before the request completes. The page has no in-flight submission guard, and task cards stay enabled while planning, allowing overlapping runs. Any failure replaces the Canvas with the same invalid `EMPTY_DOC`; no retry callback restores/resubmits the failed request. Status is generic hardcoded copy rather than truthful scenario-aware localized state.

### S06-BUG-005 — P1 — Workspace accepts unvalidated transport data and bypasses the shared client layer

The page performs direct `fetch`, parses JSON, and casts `json.data as CanvasDocument`. Runtime validation occurs only after untrusted data has entered component state; the common API client also blindly casts envelopes.

### S06-BUG-006 — P1 — Canvas/dock layout does not satisfy the persistent remaining-height shell

`AppShell` makes `main` padded/scrolling, `CanvasViewport.flex-1` has no effective flex parent, and the dock is ordinary content after the Canvas. It is not a persistent 64–74 px bottom dock while the Canvas occupies the remaining height.

### S06-BUG-007 — P1 — Required Data Table, Chart, and Receipt behaviors are incomplete

- Clear Filters is a raw button with no handler.
- Data table lacks account initials, `>10` pagination/View All, row entrance behavior, and a changed-row hook.
- Donut chart hardcodes `dataKey="value"` rather than the registered series and resolves slices incorrectly.
- Change receipt ignores required metadata, including timestamp.

### S06-BUG-008 — P1 — Generated form and delete confirmation fail accessibility contracts

Generated form uses raw controls, labels without `htmlFor`/IDs, no native required semantics, and raw help text. Delete confirmation does not place default focus on Cancel.

### S06-BUG-009 — P1 — Persistence foundation is absent

No `PersistedCanvasReference` parser, session storage behavior, or stale `NOT_FOUND` recovery exists.

### S06-BUG-010 — P1 — Live announcements are over-broad

The entire Canvas region is `aria-live`, so replacing a table/chart can announce large amounts of content. The requirement calls for a dedicated concise replacement announcement.

### S06-BUG-011 — P2 — Replacement/stagger motion is ineffective

Only the renderer root receives `.canvas-block`; nth-child delays target siblings that do not exist. There is no old-surface fade, and the stable root is not reliably re-keyed to replay entry animation.

### S06-BUG-012 — P2 — Width/grid implementation does not match the responsive contract

Canvas is capped at 1024/1152 px rather than roughly 1180–1280 px. Metric Grid creates a dynamic Tailwind class (`lg:grid-cols-${...}`), so required variants may not be emitted by static class discovery.

### S06-BUG-013 — P2 — Workspace copy and controls bypass localization/shared primitives

Renderer errors, header/dock copy, receipt/review/unsupported text, and multiple buttons/form controls are hardcoded or raw rather than using localization, Typography, and shared primitives.

## Requirement disposition

- Positive foundations: strict Canvas schemas, anti-chat framing, reduced-motion rule, modular file sizes.
- Failing: initial empty state/exit gate, exhaustive renderer, history, failure/retry, duplicate prevention, persistence, several block behaviors, accessibility, responsive sizing, motion, localization, and required DOM/E2E fixtures.

## DeepSeek V4 Flash repair prompt

```text
Implement repairs for Sprint 06 only. Read AGENTS.md, the complete strict-code-generation standards, shared execution rules, Sprint 06, and only its named canonical sections. Resolve every finding in docs/bugs/sprint-06-workspace-canvas-bug.md. Do not implement live mutation scenarios assigned to later sprints.

Fix the invalid initial document first and add a test that /workspace renders the specified task-card empty state. Refactor the command path through a runtime-validated typed mutation/client hook; validate the ApiResponse envelope and CanvasDocument before state acceptance. Preserve failed input, render a safe registered Error with functional Retry, and prevent duplicate dock/task submissions. Make Canvas fill the remaining shell height with a persistent correctly sized dock. Wire History button/count/drawer and add the missing HistoryItem/HistoryDetails shells with dialog semantics, Escape, focus trap, and restoration. Implement real surfaces for all 12 registered block discriminants, including UndoReceipt and DeleteReceipt. Complete the specified table, donut/series, form, receipt metadata, focus, clear, pagination/View All, row-change, and controlled-form behavior. Add PersistedCanvasReference/sessionStorage parsing and stale NOT_FOUND clearing. Use a dedicated concise live region. Correct replacement/stagger motion and responsive widths/grid classes. Localize all visible/a11y copy and use shared primitives/Typography. Add renderer fixtures for every block/status plus dock, task path, failure/retry, duplicate prevention, history, persistence, scroll, anti-chat, accessibility, reduced-motion, and 1440/1920/768/375 tests. Run all gates and record exact results.
```

## Final Codex resolution addendum — 2026-07-19

Status: **RESOLVED AND ACCEPTED**

All recorded workspace document, typed client, command retry/deduplication, persistent dock, History shell, 12-block renderer, controlled-form, table/chart, persistence, localization, accessibility and responsive findings were repaired. Canvas tests and the complete isolated production browser suite pass. See the Sprint 06 acceptance record for implementation evidence.
