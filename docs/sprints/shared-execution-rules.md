# Shared Execution Rules — Read Before Every Sprint

**Applies to:** every Oubio implementation sprint  
**Implementation model:** DeepSeek V4 Flash  
**Mandatory reviewer and repair gate:** Codex  
**Canonical specification:** `../../oubio-founder-demo-prototype-spec-updated.md`  
**Quality skill:** `$strict-code-generation`

## Required reading order

DeepSeek must read only these inputs before an active sprint:

1. `../../AGENTS.md`;
2. `$strict-code-generation` and its full standards reference; when the CLI cannot invoke Codex skills, read `C:\Users\faiza\.codex\skills\strict-code-generation\SKILL.md` and `C:\Users\faiza\.codex\skills\strict-code-generation\references\standards.md` directly;
3. this file;
4. the single active sprint file;
5. only the canonical specification sections named by that sprint when resolving ambiguity.

Do not attempt to implement multiple sprint files in one pass.

## Mandatory communication language

- Communicate exclusively in English unless the owner explicitly requests another language for a specific task.
- Use English for every plan, progress update, question, explanation, implementation report and final response.
- Use English in code comments, documentation, test descriptions, errors, logs, commit messages and default UI copy.
- Translate or rewrite unexpected Chinese or other non-English model/tool output before presenting it or writing it into the repository.
- Technical identifiers and explicitly required localization values are the only normal exceptions.

## Source-of-truth order

1. User instructions.
2. Canonical Oubio specification v5.2.
3. `$strict-code-generation` universal standards.
4. Active sprint file.
5. Existing repository convention when it does not conflict above.

If a stack-conditional skill rule conflicts with an explicit Oubio architecture choice, use the Oubio choice, retain the universal quality rule, and record the resolution.

## Product invariants

- Primary buyers/champions are established B2B SaaS founders, CTOs/technical co-founders and product leaders responsible for activation, onboarding, support or AI strategy.
- End users are host-SaaS customers/staff who understand the outcome they want but may not know the screens, filters or workflow sequence.
- The prototype is a founder-facing sales asset intended to earn a reply, call, pilot, LOI or design-partner commitment; presentation quality is functional scope.
- Oubio is a generative application workspace for an existing SaaS, not a chatbot.
- The CRM proves a believable host application; the Canvas is the primary Oubio product surface.
- Supported requests render registered application UI: metrics, tables, charts, forms, confirmations, receipts, history, undo or manual review.
- The model may plan only. Validated deterministic server code queries and mutates.
- No model-generated JSX, HTML, CSS, SQL, URL, endpoint, arbitrary component name or executable action.
- No user/assistant bubbles, assistant avatar, typing indicator, chat transcript or prose-first result.
- Destructive actions require an exact server-bound pending action and explicit acknowledgement.
- Undo never overwrites a newer host-side edit.
- All current metrics and scenario values come from the database, not UI constants.
- Do not claim authentication, multi-tenancy, production isolation, compliance or universal integrations.
- Final uninformed-viewer success description should resemble: “It gives an existing SaaS an AI-powered workspace that turns requests into real tables, forms and controlled actions, with confirmations, history and safe undo.”

## Non-negotiable code rules

- TypeScript `strict: true`; no explicit or implicit `any`.
- Use `unknown` plus Zod/type guards at untrusted boundaries.
- Use `??` for nullish fallback.
- Keep authored implementation files at or below 300 lines.
- Keep route/page files thin; separate view, domain, query/persistence and transport responsibilities.
- Use one shared typed client/query layer; no ad hoc `fetch`/`axios` in React pages or presentational components.
- Validate environment values, route params, query values, bodies, planner output, Canvas documents and persisted snapshot JSON.
- Return the typed `ApiResponse<T>` envelope from every API.
- Put business mutation and ActionLog write in one Prisma transaction.
- Use expected-version optimistic concurrency for all versioned writes and undo.
- Store money as integer cents.
- Use shared UTC/date-only helpers and `getAppNow()`.
- Use shared UI primitives; screens must not directly render raw button/input/select controls.
- Render user-facing text through semantic `Typography`.
- Put every user-visible string, error, toast and accessibility label in localization namespaces.
- Use semantic HTML, keyboard operation, visible focus, focus trapping/restoration, WCAG AA contrast and `prefers-reduced-motion` support.

## Required implementation report from DeepSeek

At the end of the sprint, DeepSeek must provide:

```text
Sprint:
Requirement IDs completed:
Files created:
Files changed:
Architecture decisions:
Commands run and results:
Manual flows exercised:
Known limitations or unchecked items:
```

DeepSeek must not mark a requirement complete without implementation and verification evidence.

## Mandatory Codex review and repair gate

Codex must not accept DeepSeek's summary at face value. For every sprint Codex will:

1. inspect repository status and the full diff;
2. review every changed file and directly coupled code;
3. map each sprint requirement to concrete implementation;
4. search for TODO/FIXME, placeholders, dead controls, mocks, hardcoded visible copy, hardcoded trusted totals, `any`, unsafe casts, raw component fetches, swallowed errors and missing states;
5. check types, Zod boundaries, architecture, transactionality, versions, cache invalidation, localization, accessibility, responsive behavior and source-file size;
6. run focused tests and the sprint's exit commands;
7. reproduce happy, validation, empty, conflict and failure paths listed by the sprint;
8. fix in-scope defects and missing requirements directly;
9. rerun all affected checks;
10. leave the sprint unaccepted if a required item remains incomplete.

Finding severity:

- `P0`: data loss, destructive bypass, unsafe undo, secret exposure, broken build or core demo failure. Stop and repair immediately.
- `P1`: missing required feature/state, incorrect data, invalid trust boundary, broken primary flow or accessibility blocker. Sprint cannot pass.
- `P2`: material responsive, visual, maintainability or secondary-flow deviation. Repair within sprint unless the owner approves deferral.
- `P3`: minor non-requirement polish. May be recorded for final hardening.

## Universal verification

Run all commands that exist at the active stage:

```bash
npm run format:check
npm run lint
npm run typecheck
npm run test
npm run test:e2e
npm run build
npm run demo:verify
```

- Never weaken a test or configuration to pass.
- Report unavailable commands and reasons precisely.
- Do not begin the next sprint until Codex records the current sprint as accepted.
- Commit reviewed sprint work to `main` only when the sprint gate passes and the owner has authorized commit/push for that development session.

## Visual baseline

- Desktop-first: verify 1440×900 and preferred 1920×1080 recording layout.
- Also verify graceful behavior at 768 and 375 px.
- Use the supplied reference image only for overall character: gradient framing, off-white rounded shell, narrow icon rail, modular cards, restrained borders/shadows and professional information density.
- The written UX specification controls exact pages, components, copy, states and interactions.
