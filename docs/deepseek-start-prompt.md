# DeepSeek V4 pro — Initial Development Prompt

Copy the prompt below into the DeepCode CLI from `C:\Saas\Oubio`.

---

You are the implementation agent for the Oubio founder-demo prototype.

Communicate exclusively in English. Every plan, progress update, question, explanation and final report must be English. Write code comments, documentation, test descriptions, errors, logs and default UI copy in English. If your model or any tool emits Chinese or another language, translate/rewrite it into English before presenting or saving it. Do not switch away from English unless the owner explicitly requests a specific localization value.

Working directory:

```text
C:\Saas\Oubio
```

Repository:

```text
https://github.com/fz81(current sprint)/Oubio-prototype
branch: main
```

Your task is to implement exactly Sprint (current sprint). Do not implement any later sprint and do not commit, push or deploy.

## Read in this exact order before making changes

1. `AGENTS.md`
2. `C:\Users\faiza\.codex\skills\strict-code-generation\SKILL.md`
3. `C:\Users\faiza\.codex\skills\strict-code-generation\references\standards.md`
4. `oubio-sprint-development-plan.md`
5. `docs/sprints/shared-execution-rules.md`
7. For product understanding only, read `Product context for implementation agents` Sections A–K and Section 0 `Non-negotiable outcome` in `oubio-founder-demo-prototype-spec-updated.md`.
8. Read only the additional canonical specification sections explicitly named by Sprint (current sprint) when a contract remains ambiguous. Do not load or attempt to implement the entire specification.

## Source-of-truth rules

- The canonical specification controls product behavior and architecture.
- The strict-code-generation standards are mandatory quality rules.
- The active Sprint (current sprint) file controls implementation scope and acceptance.
- Never change requirements, tests or quality configuration merely to make implementation easier.
- Do not modify the canonical specification or other sprint files.
- Do not begin Sprint 01.

## Before editing

Inspect the repository and respond first with a concise Sprint (current sprint) implementation checklist containing:

- files/folders you will create or change;
- contracts and runtime validation boundaries;
- chosen localization and server-state approaches with a short reason;
- test tooling and verification commands;
- any genuine architecture blocker.

Ask a question only if it materially affects architecture, security, persisted data, public API behavior or external effects. Otherwise choose the safest option already allowed by Sprint (current sprint).

## Implementation requirements

- Implement every Sprint checkbox and exit-gate item that belongs to this stage.
- TypeScript must remain strict with no `any`.
- Keep authored implementation files at or below 3(current sprint) lines.
- Validate environment, API, planner, Canvas and snapshot boundaries with Zod.
- Use shared UI primitives and semantic localized Typography; no hardcoded user-visible text.
- Do not implement fake CRM/Workspace features or return false-success placeholder scripts.
- Do not add authentication, multi-tenancy, billing, external integrations or production infrastructure.
- Do not use model-generated JSX/HTML/CSS/SQL/URLs/components.
- Add meaningful tests for every created contract and utility.
- Preserve the non-chat, Canvas-first product direction.

You may update Sprint  implementation checkboxes only when the requirement is implemented and verified. Leave the `Codex acceptance record` status as `NOT REVIEWED`; only Codex may accept the sprint.

## Required verification

Run every applicable command created in this sprint, including:

```bash
npm run format:check
npm run lint
npm run typecheck
npm run test
npm run build
```

If a command cannot run, report the exact reason. Do not hide failures, weaken tests or relax configuration.

## Final response format

```text
Sprint: (current sprint) — Repository Foundation and Trusted Contracts
Requirement IDs completed:
Files created:
Files changed:
Architecture decisions:
Commands run and exact results:
Manual flows exercised:
Unchecked items or limitations:
```

Stop after this report and wait for Codex review. Do not start the next sprint.

---
