# Sprint 06 — Workspace Shell and Registered Canvas Renderer

## DeepSeek instruction

Implement only `/workspace`, its shell/state foundation and fixture-driven Canvas renderer. Read `shared-execution-rules.md`. Do not implement live query/mutation scenarios yet.

## Objective

Build the full-page, explicitly non-chat Oubio Workspace and safely render every registered Canvas block from validated fixtures.

## Canonical specification sections

Sections 8, 9, 12, 17.3, 18, 19.1 and 20.

## Dependencies

Accepted Sprints 00–02.

## Positioning and route

- [ ] `S06-001` Route `/workspace`; optional `/agent` redirect only if trivial and tested.
- [ ] `S06-002` Page label `Oubio Workspace`.
- [ ] `S06-003` Subtitle `Describe an outcome. Oubio prepares the interface and completes approved work.`.
- [ ] `S06-004` Never use chat/assistant/copilot/conversation labels.

## Workspace top bar

- [ ] Oubio wordmark and Workspace label.
- [ ] Green dot plus `Connected to Northstar CRM`.
- [ ] Open CRM secondary button.
- [ ] History button with clock icon and action-count badge placeholder/query hook.
- [ ] Optional overflow only if useful; no dead control.
- [ ] No global search; preserve whitespace around Canvas.

## Canvas viewport

- [ ] Occupy remaining height above dock.
- [ ] Center at approximately 1180–1280 px readable width.
- [ ] Vertical scrolling for long documents.
- [ ] Render one CanvasDocument at a time, never a transcript.
- [ ] Surface header contains compact request pill, title, subtitle/status and generated time as appropriate.
- [ ] History will later replace current Canvas with an old receipt/review, not append a chat turn.
- [ ] Concise aria-live announcement on document replacement.

## Command dock

- [ ] Inside app shell near bottom, not browser-level fixed outside shell.
- [ ] White rounded rectangle, restrained border/shadow, height about 64–74 px.
- [ ] Placeholder `Ask Oubio to find, create, update or review something…`.
- [ ] Display platform-correct Ctrl/Command Enter hint.
- [ ] Dark circular/rounded Run arrow control with accessible name.
- [ ] Button and shortcut submission; whitespace-only input does nothing.
- [ ] Planning state disables input, prevents duplicate runs, replaces arrow with progress and shows truthful stage label such as `Reviewing invoices…`.
- [ ] Failure restores input/request when retry is possible.

## Initial empty state

- [ ] Oubio mark, `What would you like to accomplish?`, supporting copy.
- [ ] Four full task cards, not chips:
  - Review pending invoices — table/metrics icon.
  - Compare receivables — chart icon.
  - Create an invoice — form icon.
  - Update a record safely — action icon.
- [ ] Each card populates/submits its exact later demo command through one code path.
- [ ] Complete keyboard, hover, focus and pressed behavior.

## Canvas renderer requirements

- [ ] Validate complete document with Zod immediately before state acceptance/render.
- [ ] Exhaustive renderer for all 12 discriminants; unknown types become registered Error.
- [ ] One focused component file per block where reasonable.
- [ ] No dynamic model component names/imports, raw HTML, markdown or executable props.

Required focused component inventory: WorkspaceHeader, CanvasViewport, CanvasSurfaceHeader, CanvasRenderer, CommandDock, ExampleTaskGrid, MetricGridSurface, DataTableSurface, ChartSurface, GeneratedFormSurface, ChangeReceiptSurface, DeleteReceiptSurface, DeleteConfirmationSurface, ManualReviewSurface, UndoReceiptSurface, UnsupportedSurface, ErrorSurface, HistoryDrawer shell, HistoryItem shell, HistoryDetails shell and PlanningStatus. History behavior is completed in Sprint 09.

### Metric grid

- 2/3/4 columns; label/value/supporting text; neutral/positive/warning/danger/info; approved icons only.

### Data table

- Optional title/subtitle; configured columns/align/format; rows; empty message; active filters/clear; footer.
- Sticky header for long results, status pills, account initials, localized currency/date, hover.
- Up to 10 rows before internal pagination/View All; subtle row entrance; changed-row highlight hook.

### Chart

- Donut/bar/line only; title/subtitle; trusted data; category key; fixed series semantics; optional summary rendered as labelled computed insight.

### Form

- Real controlled React form; text/currency/date/select/textarea; required/value/options/help; create_invoice only; editable prefills.

### Other blocks

- Change receipt, delete receipt, delete confirmation, manual review, undo receipt, empty state, unsupported and error each have visually distinct structured layouts.
- Destructive card uses restrained red; review uses amber; success uses green without relying on color alone.

## Motion

- Fade old surface to 0.6 for ~100 ms.
- New blocks translate up 8 px/fade over 180–220 ms.
- Stagger 40–60 ms.
- Reduced-motion removes nonessential transition without hiding content.

## Persistence foundation

Parse only:

```ts
type PersistedCanvasReference =
  | { kind: "action"; actionLogId: string }
  | { kind: "pending"; pendingActionId: string };
```

- Never store snapshots, pending payloads or PlannerResult.
- Stale typed NOT_FOUND clears reference and restores empty state.
- Query/chart/unsubmitted form documents do not need cross-route persistence.

## Fixture tests

- Valid fixture for every block type and every Canvas status.
- Invalid document/unknown block safe Error.
- Dock keyboard and duplicate prevention.
- Task card submission path.
- Long table/Canvas scroll.
- Aria-live, focus, reduced motion and 1440/1920/768/375 visual checks.
- Explicit anti-chat DOM/text audit.

## Exit gate

- [ ] Workspace is visually a product workspace, never chat.
- [ ] Every block fixture renders and invalid input fails safely.
- [ ] Dock, empty task cards, motion and accessibility work.
- [ ] No live scenario/API mutation is falsely represented as complete.

## Codex acceptance record

```text
Status: ACCEPTED
Blocks verified: all 12 registered discriminants and all 6 Canvas statuses through runtime-parsed DOM fixtures; form, table, chart, confirmation, receipt, review, retry and task interactions included.
Anti-chat audit: browser DOM contains none of chat, assistant, copilot or conversation; one concise dedicated live region is present.
Defects fixed: validated initial/transport documents, real receipt surfaces, history dialog/shell inventory, duplicate guard, failed-input retry, remaining-height Canvas/dock, table pagination/filter/highlight/initials, donut key, accessible generated form, cancel focus, reference-only persistence, keyed motion, static grids, localization and responsive width.
Commands/results: typecheck PASS; lint PASS; focused Canvas/persistence/renderer tests 26/26 PASS; workspace production E2E 5/8 PASS followed by all three corrected failure/dock assertions PASS; complete suite scheduled in final regression.
Reviewer/date: Codex / 2026-07-19
```
