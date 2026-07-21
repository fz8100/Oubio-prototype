# Oubio Prototype — Sprint Development Index

**Plan version:** 1.1  
**Canonical product specification:** `oubio-founder-demo-prototype-spec-updated.md`, version 5.2  
**Repository:** `https://github.com/fz8100/Oubio-prototype`  
**Development branch:** `main`  
**Implementation model:** DeepSeek V4 Flash  
**Mandatory reviewer/repair gate:** Codex  
**Mandatory quality policy:** `$strict-code-generation`

## Purpose

The development backlog is intentionally split into small, self-contained sprint files so DeepSeek does not need to interpret one very large implementation document. The canonical product specification remains the source of product truth; the sprint files are the execution and acceptance checklists.

DeepSeek must work on one sprint only. It must read:

1. `AGENTS.md`;
2. `$strict-code-generation` and its standards reference;
3. `docs/sprints/shared-execution-rules.md`;
4. the active sprint file;
5. only the canonical specification sections named in that sprint when clarification is needed.

Codex reviews the actual implementation and diff after each sprint, fixes omissions or defects, runs required verification, and records acceptance inside that sprint file. A DeepSeek completion statement alone never advances the project.

## Ordered sprint files

| Order | Sprint | File | Primary output |
| :-- | :-- | :-- | :-- |
| Shared | Execution rules | [shared-execution-rules.md](docs/sprints/shared-execution-rules.md) | Mandatory DeepSeek/Codex workflow and universal gates |
| 00 | Foundation and contracts | [sprint-00-foundation-contracts.md](docs/sprints/sprint-00-foundation-contracts.md) | Strict repo, trusted schemas, primitives, test tooling |
| 01 | Database and deterministic seed | [sprint-01-database-seed-verification.md](docs/sprints/sprint-01-database-seed-verification.md) | Prisma, exact data, queries, reset and verification |
| 02 | Visual shell | [sprint-02-visual-shell.md](docs/sprints/sprint-02-visual-shell.md) | Tokens, typography, navigation, shared shell |
| 03 | CRM dashboard | [sprint-03-crm-dashboard.md](docs/sprints/sprint-03-crm-dashboard.md) | `/crm`, metrics, charts, attention/recent data |
| 04 | CRM accounts | [sprint-04-crm-accounts.md](docs/sprints/sprint-04-crm-accounts.md) | `/crm/accounts`, filters, table, versioned edit |
| 05 | CRM invoices | [sprint-05-crm-invoices.md](docs/sprints/sprint-05-crm-invoices.md) | `/crm/invoices`, filters, modal, conflict setup |
| 06 | Workspace and Canvas | [sprint-06-workspace-canvas.md](docs/sprints/sprint-06-workspace-canvas.md) | `/workspace`, command dock, all registered blocks |
| 07 | Query and analytics | [sprint-07-query-analytics.md](docs/sprints/sprint-07-query-analytics.md) | Required Scenarios A–C |
| 08 | Generated create flow | [sprint-08-generated-invoice-create.md](docs/sprints/sprint-08-generated-invoice-create.md) | Required Scenario D and atomic create |
| 09 | Update and History | [sprint-09-update-history.md](docs/sprints/sprint-09-update-history.md) | Required Scenario E, receipt and drawer |
| 10 | Successful undo | [sprint-10-safe-undo.md](docs/sprints/sprint-10-safe-undo.md) | Version-safe update/create/delete restoration |
| 11 | Conflict manual review | [sprint-11-conflict-manual-review.md](docs/sprints/sprint-11-conflict-manual-review.md) | Required Scenario F and no-overwrite proof |
| 12 | Delete confirmation | [sprint-12-delete-confirmation.md](docs/sprints/sprint-12-delete-confirmation.md) | Required Scenario G, replay/stale protection |
| 13 | Final hardening and hosting | [sprint-13-hardening-demo-hosting.md](docs/sprints/sprint-13-hardening-demo-hosting.md) | LLM adapter, errors, accessibility, video and optional sandbox |
| 14 | Per-session demo data isolation | [sprint-14-per-session-demo-isolation.md](docs/sprints/sprint-14-per-session-demo-isolation.md) | In-memory per-visitor session store, single Start Demo CTA, route protection |

## Dependency chain

```text
00 Foundation
├── 01 Data
├── 02 Shell
│   ├── 03 Dashboard (needs 01)
│   ├── 04 Accounts (needs 01)
│   ├── 05 Invoices (needs 01)
│   └── 06 Workspace/Canvas (needs 01)
│       ├── 07 Queries A–C
│       ├── 08 Create D (needs 07)
│       ├── 09 Update E + History (needs 05)
│       │   ├── 10 Successful Undo (needs 08)
│       │   ├── 11 Conflict F (needs 05 and 10)
│       │   └── 12 Delete G (needs 10)
└── 13 Final hardening requires all earlier sprints accepted
14 Per-session demo data isolation requires Sprint 13 accepted and the AWS Amplify hosting context
```

## Canonical specification traceability

| Specification section | Primary sprint file(s) |
| :-- | :-- |
| Product context A–K and non-negotiable outcome | Shared rules; 02; 06; 13 |
| 1 Prototype boundaries and operating profiles | Shared rules; 00; 13 |
| 2 Technology | 00 |
| 3 Visual direction/tokens/viewport | 02; final audit 13 |
| 4 Routes and shared shell | 02; page sprints 03–06 |
| 5 Data model, versions, money, clock, snapshots | 00; 01; mutation sprints 08–12 |
| 6 Exact seed data and derived assertions | 01; data use 03, 07–12 |
| 7 CRM experience | 03, 04, 05 |
| 8 Workspace UX and anti-chat rules | 06; audit 13 |
| 9 Generative UI architecture and all blocks | 00; 06; scenario sprints 07–12 |
| 10 Required scenarios A–G | 07, 08, 09, 11, 12 |
| 11 LLM contract | 00 trust contract; 13 provider implementation |
| 12 Deterministic composers | 07–12 |
| 18 Hosting and durability; 24 Sandbox; 28 Final acceptance | 13, 14 |
| 13 Execution and transactions | 08, 09, 10, 12 |
| 14 Undo | 10, 11, 12 |
| 15 History drawer | 09–12 |
| 16 APIs/envelope/run contract | 00, 01, 04, 05, 07–12 |
| 17 Component inventory | 02–06 and scenario surface sprints |
| 18 State/refresh/persistence | 03–13; final audit 13 |
| 19 Motion | 02, 06, 09; final audit 13 |
| 20 Accessibility/quality | Shared rules and every sprint; final audit 13 |
| 21 Errors/edge states | Feature sprint owning each case; complete matrix 13 |
| 22 Deterministic demo mode | 07–13 |
| 23 Reset/recording utilities | 01; extended/final 13 |
| 24 Primary video | 03, 07, 09, 11, 12; full run 13 |
| 25 Secondary scenarios | 07–12; full run 13 |
| 26 Repository structure | 00; enforced every sprint |
| 27 Build order | This index |
| 28 Acceptance criteria | Each owning sprint; final closure 13 |
| 29 Coding-agent instructions | Shared rules and AGENTS.md |
| 30 Definition of done | Sprint 13 final acceptance |

## Advancement rule

A sprint advances only when:

- every required checkbox is implemented or explicitly owner-approved for removal;
- Codex has reviewed the complete diff and repaired all P0–P2 findings;
- the sprint-specific tests and applicable global commands pass;
- the Codex acceptance record inside the sprint file is completed;
- no later sprint is used to conceal unfinished current-sprint work.

All reviewed implementation will target `main`, but commits, pushes and deployments occur only when explicitly authorized for the active development session.
