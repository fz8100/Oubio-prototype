# Sprint 13 — Planner Adapter, Error Completeness, Polish, Recording and Optional Hosting

## DeepSeek instruction

This is the final integration sprint. Read `shared-execution-rules.md`. Do not introduce new product scope. Close every acceptance criterion and unresolved P2/P3 item before declaring completion.

## Objective

Complete the optional LLM planner, every registered failure state, cross-page refresh, accessibility/motion polish, deterministic video run and optional invite-only hosted sandbox.

## Canonical specification sections

Sections 1.4, 11, 18–25, 28–30 plus all earlier acceptance criteria.

## Dependencies

All Sprints 00–12 accepted.

## Mandatory constrains (should never be skipped)  -
1. Do not defer any tasks - all tasks need to be completed and verified for completion
2. Do not silently skip any tasks - all tasks completion and verification is mandatory for completion and acceptance.
3. Do not mark any items as checked if its not verified end to end for completion against requirements.
4. write end to end Unit tests and e2e tests (both happy path,negative cases, edge case scenarios added for sprint 13) covering all scenarios and functionality 


## LLM provider adapter

- [ ] `S13-001` Keep provider code behind `lib/planner/provider.ts` with configurable tool-capable Anthropic or OpenAI-compatible adapter.
- [ ] `S13-002` Provider-native tool `plan_oubio_request` matches PlannerResult schema.
- [ ] `S13-003` Model may classify intent, choose approved operation, extract arguments, resolve obvious names from compact server data and choose presentationKey only.
- [ ] `S13-004` Model may not mutate, write Prisma/SQL, invent endpoint/UI/code/URL, calculate trusted totals or choose confirmation policy.
- [ ] `S13-005` Planner receives invoiceNumber, accountName, amountCents, status, dueAt, version only for invoices.
- [ ] `S13-006` Account context only id, name, status, ownerName, plan, mrrCents, version.
- [ ] `S13-007` Never include ActionLog snapshots/hidden metadata.
- [ ] `S13-008` System prompt demands one approved structured operation, UNKNOWN on uncertainty, integer cents, no execution claim/code/markup and server-owned policy.
- [ ] `S13-009` Validate tool output; malformed output may receive one repair retry, then registered Unsupported/Error.
- [ ] `S13-010` `POST /api/oubio/plan` accepts validated `{ request: string }`, returns a validated diagnostic PlannerResult and never mutates; `/api/oubio/run` plans internally once and never trusts a client PlannerResult.

## Deterministic demo mode completeness

With `DEMO_MODE=true` and no LLM key, exact/close forms of all commands work:

1. How many invoices are pending?
2. Show overdue invoices above $5,000.
3. Compare paid and overdue invoices this month.
4. Create an invoice for Northstar Labs for $8,500 due August 15 for onboarding support.
5. Mark invoice INV-2026-1047 as paid.
6. Undo the last invoice update.
7. Delete invoice INV-2026-1052.

- [ ] Determinism affects intent parsing only; all real DB/version/log/confirmation/undo logic remains active.
- [ ] With `DEMO_MODE=false`, correctly understood commands work through provider planner.
- [ ] Without provider and without recognizer, render Unsupported rather than crash.

## Complete error matrix

Every case uses registered Canvas UI with title, concise explanation, recovery and no raw exception:

- [ ] Unsupported request.
- [ ] Ambiguous invoice number.
- [ ] Record not found.
- [ ] Invalid amount/date.
- [ ] Malformed planner output.
- [ ] Conditional update conflict before execution.
- [ ] Pending action expired.
- [ ] Pending action already used/cancelled.
- [ ] Undo already completed.
- [ ] Record deleted before undo.
- [ ] Missing account relation during restore.
- [ ] Database/API failure.
- [ ] Stale session Canvas reference.
- [ ] Invalid/malformed stored snapshot.

## Cross-page state audit

- CRM edits invalidate dashboard/accounts/invoices.
- Oubio mutations invalidate all affected CRM queries.
- History refreshes after create/update/delete/undo/block.
- Returning from CRM rebuilds current action/pending surface.
- Undo always refetches current record.
- Query surfaces always use live DB.
- Stale persisted reference clears to empty state.

## Motion and interaction polish

- Canvas old/new timing and stagger match spec.
- Updated row green-soft/pill animation returns after 1.2 s.
- History drawer 200–240 ms.
- Buttons have hover/pressed/loading; destructive UI remains calm.
- All motion respects reduced-motion.
- Remove layout jumps, flicker, placeholder copy and inconsistent variants.

## Accessibility final audit

- Keyboard operation for every control.
- Dialog/drawer focus trap and restoration.
- Escape behavior except critical submission.
- Visible focus rings.
- Semantic table headers and one main landmark.
- Status never color-only.
- Readable currency/dates.
- Concise Canvas live region.
- Clickable checkbox labels and programmatic disabled delete.
- Minimum 14 px body at recording size and WCAG AA contrast.
- 375, 768, 1440, 1440×900 and 1920×1080 checks.

## Recording utilities and full video run

- [ ] `demo:reset` and `demo:verify` cover exact metrics, target versions, create number, successful undo, blocked undo, pending expiry/version binding and empty logs after reset.
- [ ] Run primary two-minute sequence:
  - 0:00–0:12 CRM credibility.
  - 0:12–0:34 pending metrics/table.
  - 0:34–0:54 comparison metrics/chart/insight.
  - 0:54–1:15 update receipt.
  - 1:15–1:39 CRM manual edit + blocked undo review.
  - 1:39–1:56 exact delete confirmation.
  - 1:56–2:00 Oubio end frame.
- [ ] End copy: `Oubio`, `The generative application workspace for SaaS.`, `From user intent to governed execution.`
- [ ] Validate secondary demos: generated create, overdue filter, successful undo, local delete restore, old receipt, ambiguity and expired confirmation.

Exact recording choreography and narration:

- **0:00–0:12:** Show CRM metric cards, charts, recent invoices and shell for 4–6 seconds, then click Workspace. Narration: `This is a normal B2B CRM with accounts, invoices and its existing application interface.`
- **0:12–0:34:** Run pending command; visibly show metrics, pending table and total. Narration: `Oubio does not answer with a paragraph. It creates the interface needed to inspect live product data.`
- **0:34–0:54:** Run comparison; show metrics, chart and computed insight. Narration: `The Canvas changes for the task—tables when users need records, charts when they need analysis.`
- **0:54–1:15:** Run 1047 Paid update; show receipt/diff. Narration: `For approved actions, Oubio executes the change and produces a structured receipt with undo.`
- **1:15–1:39:** Open CRM, change 1047 amount to `$11,250`, return, request undo and show Manual Review. Narration: `Because the record changed afterward, Oubio refuses to overwrite newer work and sends the action for manual review.`
- **1:39–1:56:** Request 1052 deletion; show exact summary, checkbox and disabled/enabled delete. Confirm quickly or stop before execution according to pacing. Narration: `Destructive actions are bound to the exact record and require explicit human confirmation.`
- **1:56–2:00:** Show the exact three-line Oubio end frame.

## Optional founder sandbox

Only if owner requests deployment:

- Same Next.js build, DEMO_MODE=true, FOUNDER_SANDBOX=true, fixed DEMO_NOW.
- Long-lived Node host with persistent writable disk; never ephemeral serverless SQLite.
- Small `Demo data` indicator and shared-sandbox notice.
- Owner-only protected reset using server-only DEMO_RESET_TOKEN and shared reset service.
- Reject concurrent reset attempts; never expose token in client JS.
- Public founder can use normal mutations but cannot reset unless owner explicitly provides control.
- State no concurrency isolation, auth, production durability or multi-tenancy.
- Reset before sharing and after sessions as needed.

## Final quality gates

- [ ] Full format/lint/typecheck/unit/e2e/build/demo:verify suite passes.
- [ ] No authored file over 300 lines; no any/TODO/FIXME/placeholders/dead controls/hardcoded visible copy.
- [ ] Every acceptance item in canonical Section 28 is traced and passed.
- [ ] An uninformed reviewer describes Oubio as intent-to-working-interface/governed-action, not chatbot/CRM demo.
- [ ] Codex reviews every remaining diff and repairs all P0–P2 findings.

## Exit gate

- [ ] Local prototype is recording-ready and all seven scenarios work after reset.
- [ ] LLM path is constrained and works when configured.
- [ ] Optional sandbox is either deliberately not deployed or accurately configured/tested.
- [ ] Final visual, accessibility, security and reliability acceptance passes.

## Codex acceptance record

```text
Status: NOT REVIEWED
Full-suite results:
Video run result:
Section 28 trace result:
Defects fixed:
Hosting status:
Residual risks:
Reviewer/date:
```
