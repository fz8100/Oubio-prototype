# Oubio

**Oubio is a managed agentic application workspace for existing B2B SaaS products.**
Users describe what they need in plain English, and Oubio renders a working,
interactive interface for that task — metric cards, filtered tables, charts,
validated forms, change previews, confirmations and receipts — then executes
approved actions against the host product's real data.

Oubio is not a chatbot bolted onto a dashboard. Natural language is only the
input; the product is the **Oubio Canvas**, the generated UI that helps the user
finish the job.

## Live demo

**https://demo.oubio.co**

The demo is a realistic CRM (dashboard, accounts, invoices) with an Oubio
Workspace built in. Try requests such as:

- "Show me overdue invoices"
- "Which accounts have the highest outstanding balance?"
- "Create an invoice for Acme Robotics for $4,500"
- "Mark invoice INV-2026-1042 as paid"
- "Delete the draft invoice for BrightBridge Studio"

Each visitor gets an isolated, seeded copy of the demo data for a 30-minute
session, so you can change and delete records freely without affecting anyone
else. You can reset your session at any time from the workspace.

## Why it matters

| Problem in typical SaaS | What Oubio does |
| --- | --- |
| Users must translate goals into menus, filters and forms | The user states the outcome; Oubio builds the right screen |
| Onboarding and multi-step setup delay time-to-value | Oubio gathers missing inputs and walks the workflow in one place |
| Copilots answer with text but don't finish the work | Oubio reads live data and executes create, update and delete actions |
| Building a safe agent layer in-house is expensive | Oubio provides orchestration, generative UI, approvals, audit and undo |

## Governed execution

Trust is the core of the design:

- **Server-verified figures.** The model chooses *which* data to show and *how*
  to lay it out; every number, count, status and table row is computed by the
  server from the data source. The model never supplies a figure rendered as fact.
- **Deterministic writes.** The agent only *proposes* a change; the server
  validates and executes it through the product's existing services.
- **Human-in-the-loop.** Destructive actions such as deletes require explicit
  confirmation.
- **Audit history.** Every change is recorded in an action log.
- **Safe undo.** Supported actions can be undone, and undo is blocked — routed
  to manual review — when newer data would be overwritten.
- **Honest scope.** Requests outside the product's capabilities get an
  out-of-scope surface instead of a fabricated answer.

## How the agent works

A bounded tool-calling loop sends the user's request to the model with a set of
read tools (`query_invoices`, `query_accounts`, `aggregate_invoices`,
`get_invoice`, `get_account`, `get_dashboard_metrics`), write-proposal tools
(`propose_create_invoice`, `propose_update_invoice`, `propose_delete_invoice`)
and a single `render` tool. The model gathers data, reasons over it, and emits a
canvas specification; the server verifies it, fills in computed values, and
returns the final canvas document. LLM calls retry on transient failures
(429, 5xx, timeouts).

## Tech stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 15 (App Router, API routes, middleware), React 19, TypeScript 5 |
| UI | Tailwind CSS, Radix UI, lucide-react, Geist |
| Charts | Recharts |
| Data fetching | TanStack React Query v5 |
| Validation | Zod (API contracts and canvas schema) |
| LLM | DeepSeek (`deepseek-chat`) via an OpenAI-compatible tool-calling API |
| Database | AWS DynamoDB (AWS SDK v3), DynamoDB Local supported |
| Hosting | AWS Amplify |
| Testing | Vitest + Testing Library (unit/integration), Playwright (end-to-end) |
| Quality gates | ESLint (zero warnings), Prettier, strict typecheck, demo verification scripts |

## Branches

| Branch | Purpose |
| --- | --- |
| `main` | Reserved for the upcoming MVP build. Currently contains only this README. |
| `demo` | Source of the hosted prototype, deployed to https://demo.oubio.co. |

## Running the prototype locally

The prototype source lives on the `demo` branch.

```bash
git checkout demo
npm install
cp .env.example .env   # then fill in the values below
npm run db:seed        # seed accounts and invoices into DynamoDB
npm run dev            # http://localhost:3000
```

Requires Node.js 20.9 or later.

Key environment variables (see `.env.example` for the full list):

| Variable | Purpose |
| --- | --- |
| `PLANNER_API_KEY` | API key for the LLM provider |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | DynamoDB credentials (use `OUBIO_AWS_*` on Amplify) |
| `DYNAMODB_ENDPOINT` | Optional; point at DynamoDB Local |
| `DEMO_MODE` / `DEMO_NOW` | Pin the app clock to a fixed demo date |
| `FOUNDER_SANDBOX` / `DEMO_RESET_TOKEN` | Owner-managed sandbox mode with a protected reset endpoint |

Useful scripts:

```bash
npm run typecheck    # strict TypeScript check
npm run lint         # ESLint, zero warnings allowed
npm test             # Vitest suite
npm run test:e2e     # Playwright end-to-end tests
npm run demo:reset   # re-seed demo data
npm run demo:verify  # verify the demo data and flows
```

## Status

This is a founder-demo prototype, not the production integration platform.
Authentication, multi-tenancy, host adapters, capability-manifest onboarding and
billing are intentionally out of scope.
