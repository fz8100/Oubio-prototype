# Oubio — Founder Demo Prototype Specification

**Version:** 5.2  
**Status:** Implementation-ready recording and founder-sandbox prototype specification  
**Audience:** CLI coding agents such as DeepSeek V4 Pro, Claude Code, Codex, Cursor, and a human reviewer  
**Primary objective:** Build a polished, local CRM and an impressive two-minute Oubio demonstration that makes founders understand that Oubio is a generative application workspace—not a chatbot wrapper.


---

# Product context for implementation agents

This section explains the product vision behind the prototype. Read it before making architecture, UX, copy, data-model, or interaction decisions. When implementation details are ambiguous, choose the option that best reinforces this product context.

## A. What Oubio is

**Oubio is a managed agentic application workspace for existing B2B SaaS products.** It gives the host SaaS a new outcome-oriented interface where an end user can describe what they need in plain English and receive a working, interactive UI that helps complete the task.

Oubio is not primarily a chat assistant. Natural language is only one input mechanism. The main product is the **Oubio Canvas**, which renders the interface required for the current task, such as:

- metric cards and summaries;
- filtered data tables;
- detail panels;
- charts;
- forms with validated fields;
- before-and-after change previews;
- deletion or destructive-action confirmations;
- progress and execution states;
- completed-action receipts;
- history and undo controls;
- conflict and manual-review surfaces.

The Canvas should feel like a native application workspace that happens to understand user intent, not like ChatGPT placed inside a SaaS dashboard.

## B. What we are building in this prototype

This document specifies a polished local demonstration consisting of two connected surfaces:

1. **A realistic CRM host application** with dashboards, accounts, invoices, metrics, charts, tables, record-detail views, and manual-edit modals.
2. **A dedicated Oubio Workspace route** inside that CRM, where natural-language requests cause different generative-UI surfaces to appear and governed actions to execute against the same underlying data.

The CRM exists to make the demonstration believable. It represents the kind of existing SaaS product that would add Oubio. The Oubio Workspace exists to demonstrate the new user experience and safety model.

The prototype is not the production integration platform. It does not need authentication, multi-tenancy, a host adapter, capability-manifest onboarding, billing, or external APIs. Those production concerns are intentionally excluded so the prototype can focus on the experience founders need to see. The same build may optionally be deployed as a low-traffic, invite-only founder sandbox; that deployment remains demo infrastructure and must not be described as production-ready.

## C. Primary objective of the prototype

The prototype will be recorded as an approximately two-minute founder-facing video and used in cold outreach. Its job is to make a B2B SaaS founder or CTO quickly understand three things:

1. **This is not another chatbot or thin LLM wrapper.** Oubio generates useful application UI rather than relying on prose responses.
2. **It can perform real work.** Oubio reads live application data, gathers missing inputs, updates records, and completes approved workflows.
3. **Execution is governed.** Sensitive actions use confirmations, all changes are logged, supported actions can be undone, and unsafe undo is blocked when newer data would be overwritten.

The prototype succeeds when a relevant founder can imagine Oubio inside their own product and becomes interested enough to reply, request a call, discuss a pilot, sign an LOI, or place a small design-partner deposit.

## D. Who Oubio serves

### Buyers and champions

The initial buyers are:

- founders of established B2B SaaS products;
- CTOs and technical co-founders;
- product leaders responsible for activation, onboarding, support, or AI strategy.

They want to add meaningful agentic capability without building and maintaining an entire agent runtime, generative-UI system, action-governance layer, history system, and undo architecture themselves.

### End users

The end users are the host SaaS product's customers and staff. Examples include:

- an operations manager using a field-service product;
- a salesperson using a CRM;
- an administrator configuring an HR platform;
- a property manager using property-management software;
- a new customer completing onboarding in a vertical SaaS product.

These users may know the outcome they want but not which screens, filters, forms, or settings are required to achieve it.

## E. Problems Oubio solves

Existing B2B SaaS products commonly have several related problems:

### 1. Users must translate goals into navigation

A user may know, “Show overdue invoices,” “Set up my company,” or “Change this account to Active,” but the product forces them to discover the correct menu, page, filter, form, and sequence of clicks.

### 2. Complex onboarding delays time-to-value

New users often need to complete several setup steps across different screens before reaching their first useful outcome. This creates abandonment, support tickets, implementation calls, and slow activation.

### 3. Traditional copilots answer but do not complete workflows

Many SaaS copilots return text instructions or summaries. They do not render the working table, form, review state, or confirmation interface needed to complete the task, and they often cannot safely execute the final action.

### 4. Building a safe agent layer internally is expensive

A host SaaS team would otherwise need to build:

- model orchestration;
- structured tool planning;
- generative UI;
- action validation;
- human approvals;
- audit history;
- data snapshots;
- undo and conflict handling;
- failure-state UX;
- security boundaries around model-generated actions.

Oubio aims to supply this reusable layer.

## F. How Oubio helps host SaaS companies

Oubio can help a host SaaS company:

- reduce friction in complex workflows;
- improve onboarding completion and time-to-value;
- reduce “how do I…?” support requests;
- let users complete tasks without learning the entire navigation structure;
- increase feature adoption by making buried capabilities discoverable through intent;
- offer differentiated AI functionality without exposing raw model behaviour to critical backend actions;
- preserve control through approved operations, confirmation policies, history, and undo;
- support multiple niches through reusable UI components and host-specific data/actions.

For onboarding specifically, Oubio can collect information naturally, render a structured form, prefill what it understood, allow the user to edit the values, and submit the exact reviewed payload when the user confirms. This allows an onboarding journey to happen inside one coherent workspace instead of forcing the user through many unrelated screens.

## G. Core product features represented by this prototype

The prototype must visibly represent these product capabilities:

1. **Intent input** — the user can state a goal or task in natural language.
2. **Live-data retrieval** — Oubio queries the CRM's actual local database.
3. **Generative UI** — the Canvas selects and renders the appropriate structured surface instead of replying with paragraphs.
4. **Analytical presentation** — suitable questions produce metric cards, tables, charts, and concise labelled insights.
5. **Form generation and data collection** — Oubio can gather missing information, prefill a form, validate it, and present a submit CTA.
6. **Deterministic action execution** — the LLM proposes a typed plan; server code validates and performs the database operation.
7. **Human-in-the-loop controls** — destructive actions pause and show exactly what will be affected before execution.
8. **Action receipts** — every successful mutation produces a clear visual record of what changed.
9. **History** — users can inspect prior actions in a polished, persistent history drawer.
10. **Safe undo** — supported actions restore the prior state only when the record has not changed since Oubio's action.
11. **Manual-review protection** — when a later manual edit makes automatic undo unsafe, Oubio renders a structured conflict surface and refuses to overwrite the newer data.
12. **Canvas continuity** — each result remains part of a coherent operational workspace rather than becoming a sequence of chat bubbles.

## H. Canonical end-to-end interaction model

Every prototype scenario should follow this general pattern:

```text
User expresses intent
→ Planner converts intent into a typed plan
→ Server validates the plan and resolves data
→ Surface composer selects a supported Canvas component
→ Canvas renders a table, chart, form, preview, confirmation, or receipt
→ User reviews or supplies any missing information
→ Deterministic server code executes the approved action
→ Action and snapshots are stored
→ Canvas renders the result and exposes History / Undo when applicable
```

For destructive actions:

```text
Model proposes destructive action
→ Server creates an exact pending action
→ Canvas shows the exact record and consequences
→ User checks the acknowledgement box
→ User clicks the confirmation CTA
→ Server executes the already-bound action without re-planning
```

For undo:

```text
User requests Undo
→ Server loads the action snapshot and expected post-action version
→ If current version matches, restore safely
→ If current version differs, make no change and render Manual Review Required
```

## I. Product and UX principles

The coding agent must preserve these principles throughout implementation:

- **Canvas first:** generated application UI is the primary output.
- **UI over prose:** use structured components for results, actions, warnings, confirmations, and errors. Text should support the interface, not replace it.
- **Model plans; code executes:** never let model output directly mutate the database or generate arbitrary executable code.
- **Visible control:** users should always understand what will happen or what just happened.
- **No silent destructive action:** deletion requires an exact confirmation surface.
- **No unsafe rollback:** newer user changes must never be silently overwritten.
- **Credible host application:** the CRM must look realistic enough to make the Oubio transformation believable.
- **Reusable component grammar:** the prototype should use a defined set of polished Canvas components, not one-off hardcoded pages for every command.
- **Presentation matters:** spacing, hierarchy, empty/loading/error states, transitions, and data realism are part of the product demonstration, not optional polish.

## J. What Oubio is not

Do not implement or describe Oubio as:

- a general-purpose chatbot;
- a support-chat widget;
- an AI search bar that only returns prose;
- an autonomous browser-control bot based on screen scraping;
- a system that lets an LLM call arbitrary URLs or database queries;
- a universal no-code integration that supports every SaaS without configuration;
- a replacement for the host application's authentication or authorization.

For this prototype, the CRM operations are wired locally in code. In the eventual product, the host SaaS would approve the capabilities Oubio may use and retain final authorization over its own data and users.

## K. Founder-demo success test

Before considering the prototype complete, show the two-minute flow to someone who has not read this document and ask them what the product does. A successful answer should resemble:

> “It gives an existing SaaS an AI-powered workspace that turns requests into real tables, forms, and controlled actions, with confirmations, history, and safe undo.”

If the viewer describes it mainly as a chatbot, copilot, search box, or CRM demo, the UX has failed and must be revised.

---

## 0. Non-negotiable outcome

The finished prototype must communicate this product idea within the first 20 seconds:

> **Oubio turns a user’s intent into a working interface and a governed application action.**

The command box is only the input. The product is the generated Canvas containing tables, forms, charts, change previews, confirmation controls, receipts, history, undo, and manual-review states.

The prototype must not resemble:

- ChatGPT embedded in a SaaS;
- a support chatbot;
- a narrow command bar placed over a plain table;
- a text-response assistant;
- an unstyled CRUD demo.

The prototype must look credible enough that a founder watching a two-minute video could imagine Oubio inside their own SaaS product.

---

# 1. Prototype boundaries

## 1.1 In scope

Build two connected experiences backed by the same local SQLite database:

1. **A polished CRM application** that looks like a real B2B SaaS.
2. **The Oubio Workspace**, a dedicated full-page generative-UI Canvas.

The prototype must demonstrate:

- realistic CRM dashboard metrics and charts;
- accounts and invoices with editable rows;
- modal-based manual editing;
- natural-language planning;
- query results rendered as tables and metric cards;
- charts rendered for analytical questions;
- generated forms for create/setup actions;
- deterministic create and update actions;
- deletion requiring exact human confirmation;
- modern action history;
- successful undo;
- conflict-safe undo that requires manual review after the host UI changes the record;
- real persistence through Prisma and SQLite;
- deterministic reset for repeated video recording.

## 1.2 Explicit non-goals

Do not add any of the following:

- user authentication;
- multi-tenancy;
- endpoint/capability configuration UI;
- billing;
- production AWS infrastructure;
- Auth0, Cognito, Clerk, Supabase, or Firebase integration;
- arbitrary external APIs;
- email, SMS, payments, subscriptions, or webhooks;
- universal OpenAPI support;
- model-generated React, HTML, CSS, SQL, URLs, or arbitrary API calls;
- drag-and-drop dashboard builders;
- mobile-first layouts;
- advanced permissions;
- bulk mutation beyond a single record;
- production compliance claims.

## 1.3 Expected implementation time

Because visual presentation is a core requirement, do not treat this as a two-day throwaway CRUD application.

Expected focused implementation time:

- **Day 1:** foundation, database, seed data, app shell;
- **Day 2:** polished CRM dashboard, accounts and invoice tables, edit modals;
- **Day 3:** Oubio Workspace, Canvas renderer, planner and query surfaces;
- **Day 4:** mutations, receipts, pending deletion confirmation, history;
- **Day 5:** undo, conflict review, animations, deterministic demo mode and recording polish.

A strong implementation may take 5–7 days depending on the coding agent and review effort.

## 1.4 Operating profiles

Use one codebase and one data model. Do not create a second implementation for hosting.

### Local recording profile

```text
DEMO_MODE=true
FOUNDER_SANDBOX=false
DEMO_NOW=2026-07-18T12:00:00.000Z
```

- use local SQLite at `./dev.db`;
- run `npm run demo:reset` before recording;
- make all required commands deterministic;
- preserve complete query, mutation, history, confirmation and undo behaviour.

### Optional founder-sandbox profile

```text
DEMO_MODE=true
FOUNDER_SANDBOX=true
DEMO_NOW=2026-07-18T12:00:00.000Z
```

- deploy the same Next.js application to a long-lived Node.js host with a persistent writable disk;
- use the same SQLite database and migrations;
- show a small `Demo data` indicator and a concise notice that changes affect a shared sandbox;
- provide an owner-operated reset control or protected reset endpoint using `DEMO_RESET_TOKEN`;
- reset the sandbox before sharing a link and after a founder session when necessary;
- do not claim concurrency isolation, production durability, authentication or multi-tenancy;
- do not deploy this SQLite profile to an ephemeral serverless filesystem.

This shared-sandbox model is intentionally suitable only for invited, low-volume evaluation. Per-visitor isolated databases, accounts and tenant isolation remain production-platform work and are outside this prototype.

---

# 2. Technology

| Layer | Required choice | Notes |
| :-- | :-- | :-- |
| Framework | Next.js App Router + TypeScript | Use one repository. |
| Styling | Tailwind CSS | Use CSS variables for design tokens. |
| UI primitives | Radix UI or shadcn/ui primitives | Dialog, Drawer/Sheet, Tooltip, Tabs, Dropdown. Do not accept default styling without refinement. |
| Icons | Lucide React | Use one consistent outline icon set. |
| Charts | Recharts | Donut, line and bar charts only. |
| Database | SQLite | File: `./dev.db`. |
| ORM | Prisma | Typed models, migration and seed script. |
| Validation | Zod | Validate planner output, form data and server payloads. |
| Dates | date-fns | Formatting and comparisons. |
| LLM | Configurable tool-capable provider | Anthropic or OpenAI-compatible adapter. The model plans only. |
| Animation | CSS transitions; optional Framer Motion | Keep animation subtle and fast. |

Recommended packages:

```bash
npm install @prisma/client zod recharts lucide-react date-fns
npm install @radix-ui/react-dialog @radix-ui/react-tabs @radix-ui/react-tooltip
npm install -D prisma tsx
```

Optional:

```bash
npm install framer-motion
```

Run target:

```text
http://localhost:3000
```

---

# 3. Visual design direction

If a separate reference image is supplied, treat it as visual direction rather than a layout to copy literally. The tokens and requirements in this section remain authoritative when no reference image is present.

## 3.1 Overall visual character

The application should feel:

- premium but restrained;
- bright and spacious;
- modern B2B SaaS;
- rounded without looking childish;
- information-dense without feeling cramped;
- calm, trustworthy and operational.

Use:

- a soft peach-to-blue page background outside the application shell;
- an off-white application shell;
- white cards with subtle borders;
- generous internal spacing;
- large rounded corners;
- soft shadows only where elevation is meaningful;
- one dark primary accent plus restrained semantic status colors;
- charts with clean lines and no heavy grid clutter.

Do not use:

- glassmorphism everywhere;
- neon gradients inside cards;
- dark chatbot panels;
- oversized AI sparkle icons;
- assistant avatars;
- speech bubbles;
- excessive glowing borders;
- generic unstyled shadcn defaults.

## 3.2 Design tokens

Implement these as CSS variables so the coding agent has one source of truth.

```css
:root {
  --page-bg-start: #f8b47a;
  --page-bg-middle: #eef2f7;
  --page-bg-end: #72b7ee;

  --app-bg: #f6f8fb;
  --surface: #ffffff;
  --surface-subtle: #f9fafc;
  --surface-selected: #edf4ff;

  --text-primary: #111827;
  --text-secondary: #5f6b7a;
  --text-tertiary: #8d98a7;

  --border: #e4e9f0;
  --border-strong: #d4dbe5;

  --accent: #12282d;
  --accent-hover: #1b3b42;
  --accent-soft: #e9f0f1;

  --blue: #3d8bfd;
  --blue-soft: #e9f2ff;
  --green: #1fa76f;
  --green-soft: #e8f8f1;
  --orange: #f58a32;
  --orange-soft: #fff1e5;
  --red: #d9485f;
  --red-soft: #fdecef;
  --violet: #7c5cff;
  --violet-soft: #f0edff;
  --yellow: #d89d20;
  --yellow-soft: #fff7de;

  --radius-sm: 10px;
  --radius-md: 16px;
  --radius-lg: 22px;
  --radius-xl: 28px;

  --shadow-shell: 0 28px 70px rgba(36, 57, 76, 0.18);
  --shadow-popover: 0 18px 45px rgba(34, 48, 65, 0.16);
}
```

## 3.3 Typography

Use Geist or Inter.

- App page title: 32–38 px, medium weight.
- Section title: 18–22 px, medium weight.
- Card title: 15–17 px, medium weight.
- Body and table text: 14 px.
- Supporting labels: 12–13 px.
- Large metric value: 28–34 px.

Avoid extra-bold headings. Use spacing and hierarchy rather than heavy font weight.

## 3.4 Recording viewport

Optimise desktop layout for:

```text
1440 × 900 minimum
1920 × 1080 preferred recording resolution
```

The main application shell should have:

- outer page padding: 24–36 px;
- application shell border radius: 28 px;
- application shell minimum height: calc(100vh - 48px);
- maximum content width: none; use available desktop width;
- no horizontal scrolling at 1440 px.

Responsive tablet/mobile behaviour only needs to degrade gracefully. The prototype is desktop-first.

---

# 4. Routes and application shell

## 4.1 Required routes

```text
/crm                 CRM dashboard overview
/crm/accounts        Accounts table
/crm/invoices        Invoices table
/workspace           Oubio generative workspace
```

Optional redirect:

```text
/agent → /workspace
```

## 4.2 Shared app shell

Both the CRM and Workspace should feel like parts of the same host SaaS.

### Left navigation

A narrow 68–76 px icon rail:

1. Overview
2. Accounts
3. Invoices
4. Oubio Workspace
5. Settings (visual only)

Requirements:

- Oubio wordmark at top;
- active item displayed with dark circular or rounded-square background;
- tooltip on hover;
- no expanded text sidebar;
- icons vertically centred with generous gaps;
- Settings anchored near the bottom.

### Top bar

CRM pages:

- compact breadcrumb or page context;
- global search input;
- small help/settings/notification icons;
- static demo user profile: **Maya Chen — Revenue Operations**.

Workspace page:

- Oubio Workspace label and short status indicator;
- “Open CRM” secondary button;
- History button with action count badge;
- no global search bar;
- enough empty space to keep the Canvas dominant.

---

# 5. Data model

Use two primary business entities so the prototype resembles a real CRM and supports invoice questions.

## 5.1 Prisma schema

```prisma
datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

model Account {
  id          String   @id @default(cuid())
  name        String
  industry    String
  ownerName   String
  status      String   @default("Active") // Lead | Active | At Risk | Churned
  plan        String   @default("Growth") // Starter | Growth | Scale
  mrrCents    Int      @default(0)
  contactName String
  contactEmail String
  version     Int      @default(1)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  invoices    Invoice[]
}

model Invoice {
  id            String   @id @default(cuid())
  invoiceNumber String   @unique
  accountId     String
  amountCents   Int
  status        String   @default("Pending") // Draft | Pending | Overdue | Paid
  issuedAt      DateTime
  dueAt         DateTime
  description   String
  version       Int      @default(1)
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  account       Account  @relation(fields: [accountId], references: [id], onDelete: Restrict)
}

model ActionLog {
  id                   String   @id @default(cuid())
  command              String
  actionType           String   // CREATE | UPDATE | DELETE
  entityType           String   // Account | Invoice
  targetId             String
  entityLabel          String
  beforeState          String?
  afterState           String?
  versionAtExecution   Int?
  status               String   @default("EXECUTED")
  // EXECUTED | REVERTED | REVERT_BLOCKED | FAILED
  undoAvailable        Boolean  @default(false)
  failureReason        String?
  createdAt            DateTime @default(now())
  revertedAt           DateTime?
}

model PendingAction {
  id                   String   @id @default(cuid())
  command              String
  actionType           String
  entityType           String
  targetId             String
  entityLabel          String
  expectedVersion      Int
  resolvedPayload      String
  payloadHash          String
  payloadSchemaVersion Int      @default(1)
  status               String   @default("PENDING")
  // PENDING | CONFIRMED | CANCELLED | EXPIRED | EXECUTED
  expiresAt            DateTime
  createdAt            DateTime @default(now())
  executedAt           DateTime?
}
```

## 5.2 Version rule

Every host-side or Oubio-side mutation must increment `version`.

This includes:

- CRM edit modal save;
- Oubio update;
- Oubio undo;
- create starts at version 1;
- restored local prototype record receives a newer version.

All update and undo writes must use optimistic concurrency through an expected-version condition.

## 5.3 Money rule

Store money as integer cents. Never use floating-point currency values.

## 5.4 Date and demo-clock rule

All date-sensitive demo behaviour must use a shared clock helper rather than calling `new Date()` throughout the application.

```ts
getAppNow(): Date
```

- when `DEMO_MODE=true`, `getAppNow()` returns `DEMO_NOW`;
- the required default is `2026-07-18T12:00:00.000Z`;
- when `DEMO_MODE=false`, it returns the real current time;
- store timestamps as UTC `DateTime` values;
- treat invoice issue and due values as calendar dates and format them consistently without timezone-driven day shifts;
- define “this month” using UTC calendar boundaries as `issuedAt >= startOfUtcMonth(getAppNow())` and `< startOfNextUtcMonth(getAppNow())`;
- define “due within 14 days” as due on or after the demo calendar date and before the start of the fifteenth following calendar day.

Do not use the workstation date directly in composers, seed verification or deterministic command handling.

## 5.5 Snapshot and action-log semantics

Serialize snapshots through versioned Zod schemas owned by the server. Never store arbitrary request objects or raw Prisma results as snapshots.

- CREATE: `beforeState = null`, `afterState = created mutable business state`, `versionAtExecution = 1`;
- UPDATE: store both states and set `versionAtExecution` to the post-update version;
- DELETE: store the pre-delete state in `beforeState`, leave `afterState = null`, and store the deleted record version in `versionAtExecution`;
- successful undo marks the original log `REVERTED` and sets `revertedAt`;
- blocked undo marks it `REVERT_BLOCKED` without changing the business record;
- failed validation or planning does not create an ActionLog;
- a database failure may be recorded as `FAILED` only through a separate best-effort audit write after the failed transaction has rolled back. Failure logging must never make a partial business mutation appear successful.

---

# 6. Exact seed data

Seed deterministic data so every demo command works after reset.

## 6.1 Accounts

| Name | Industry | Owner | Status | Plan | MRR | Primary contact |
| :-- | :-- | :-- | :-- | :-- | --: | :-- |
| Acme Robotics | Manufacturing | Maya Chen | Active | Scale | $12,500 | Olivia Brooks |
| Northstar Labs | Analytics | Liam Patel | Active | Growth | $7,800 | Ethan Cole |
| Harbor Health Systems | Health Admin | Maya Chen | At Risk | Scale | $15,200 | Ava Morgan |
| Summit Freight | Logistics | Noah Williams | Active | Growth | $6,400 | Lucas Reed |
| BrightBridge Studio | Agency | Sophia Kim | Lead | Starter | $1,900 | Emma Stone |
| Orbit Foods | Food Distribution | Liam Patel | Active | Growth | $5,600 | Mason Lee |
| Nova Retail | Retail Technology | Sophia Kim | Active | Scale | $10,800 | Mia Carter |
| Peak Property Group | Property Management | Noah Williams | Lead | Starter | $2,300 | James Hall |

Use these deterministic contact emails:

| Account | Email |
| :-- | :-- |
| Acme Robotics | `olivia@acmerobotics.example` |
| Northstar Labs | `ethan@northstarlabs.example` |
| Harbor Health Systems | `ava@harborhealth.example` |
| Summit Freight | `lucas@summitfreight.example` |
| BrightBridge Studio | `emma@brightbridge.example` |
| Orbit Foods | `mason@orbitfoods.example` |
| Nova Retail | `mia@novaretail.example` |
| Peak Property Group | `james@peakproperty.example` |

## 6.2 Invoices

Seed at least 14 invoices. Use these exact records so query totals are stable:

| Invoice | Account | Amount | Status | Issued date | Due date | Description |
| :-- | :-- | --: | :-- | :-- | :-- | :-- |
| INV-2026-1041 | Acme Robotics | $12,500 | Paid | 2026-06-01 | 2026-06-30 | Annual platform subscription |
| INV-2026-1042 | Northstar Labs | $7,800 | Pending | 2026-07-01 | 2026-07-24 | July platform subscription |
| INV-2026-1043 | Harbor Health Systems | $15,200 | Overdue | 2026-07-01 | 2026-07-05 | July platform subscription |
| INV-2026-1044 | Summit Freight | $6,400 | Pending | 2026-07-01 | 2026-07-29 | July platform subscription |
| INV-2026-1045 | BrightBridge Studio | $1,900 | Draft | 2026-07-10 | 2026-08-02 | Starter plan proposal |
| INV-2026-1046 | Orbit Foods | $5,600 | Paid | 2026-07-01 | 2026-07-10 | July platform subscription |
| INV-2026-1047 | Nova Retail | $10,800 | Pending | 2026-07-01 | 2026-07-22 | July platform subscription |
| INV-2026-1048 | Peak Property Group | $2,300 | Overdue | 2026-06-08 | 2026-07-08 | Pilot subscription |
| INV-2026-1049 | Acme Robotics | $4,500 | Overdue | 2026-07-01 | 2026-07-12 | Additional implementation work |
| INV-2026-1050 | Northstar Labs | $3,200 | Paid | 2026-06-01 | 2026-06-28 | Data migration service |
| INV-2026-1051 | Harbor Health Systems | $2,750 | Pending | 2026-07-01 | 2026-07-31 | Training package |
| INV-2026-1052 | Summit Freight | $1,850 | Pending | 2026-07-05 | 2026-08-04 | Additional user seats |
| INV-2026-1053 | Orbit Foods | $4,000 | Paid | 2026-06-03 | 2026-07-03 | Integration support |
| INV-2026-1054 | Nova Retail | $6,250 | Overdue | 2026-06-01 | 2026-07-01 | Analytics module |

Derive all dashboard metrics from the database. Do not hardcode metric values in UI components.

After reset, verification must assert these exact derived values:

| Metric | Expected value |
| :-- | --: |
| Active + At Risk MRR | $58,300 |
| Active accounts | 5 |
| At Risk accounts | 1 |
| Pending invoices | 5 / $29,600 |
| Overdue invoices | 4 / $28,250 |
| Outstanding receivables | 9 / $57,850 |
| Paid invoices | 4 / $25,300 |
| Draft invoices | 1 / $1,900 |
| All invoices | 14 / $85,050 |
| Overdue invoices above $5,000 | 2 / $21,450 |
| Pending due within 14 days of `DEMO_NOW` | 4 / $27,750 |
| July 2026 Paid invoices by issue date | 1 / $5,600 |
| July 2026 Overdue invoices by issue date | 2 / $19,700 |
| July 2026 total invoiced amount | $56,800 |

For Scenario C, the computed callout is therefore approximately `Overdue receivables represent 34.7% of this month's invoiced amount.` Never hardcode the percentage; calculate it from the filtered database result.

---

# 7. CRM experience

## 7.1 `/crm` dashboard layout

The dashboard must resemble a complete SaaS product, not a table demo.

### Header

- Eyebrow: `Revenue workspace`
- Title: `Good morning, Maya`
- Subtitle: `Here is what needs your attention across accounts and invoices.`
- Right side: period switcher with `This month` selected.

### Metric row

Four cards:

1. **Monthly recurring revenue**
   - value derived from active/at-risk accounts;
   - small comparison label such as `+8.4% from last month` can be static demo text;
   - miniature sparkline.

2. **Outstanding receivables**
   - sum of Pending + Overdue invoices;
   - supporting label with invoice count.

3. **Overdue invoices**
   - count and amount;
   - orange/red semantic treatment.

4. **Active accounts**
   - count of Active accounts;
   - supporting label showing At Risk count.

Cards should share height and use subtle icons inside tinted circular backgrounds.

### Main dashboard grid

Use a responsive 12-column grid.

#### Revenue trend card — 7 columns

- line chart for the past six months;
- two lines: invoiced and collected;
- compact legend;
- no heavy background grid;
- chart data can be static seed analytics because historical monthly tables are outside scope.

#### Receivables by status card — 5 columns

- donut chart for Paid, Pending, Overdue and Draft;
- legend with count and amount;
- total amount centred in donut or displayed below.

#### Invoice overview card — 8 columns

- horizontal status bars for Pending, Overdue, Paid and Draft;
- show count and total for each;
- clicking a status navigates to `/crm/invoices?status=...`.

#### Accounts needing attention card — 4 columns

Show 3–4 compact account cards:

- account name;
- owner;
- status badge;
- outstanding invoice amount;
- `View` affordance.

### Recent invoices table

A polished table with 6–8 most recent invoices:

- Invoice number;
- Account;
- Amount;
- Status;
- Due date;
- Updated time;
- kebab actions;

Clicking a row opens the invoice edit modal. The row must have hover and focus states.

## 7.2 `/crm/accounts`

### Page controls

- title and account count;
- search input;
- filter chips: All, Active, At Risk, Lead, Churned;
- `Add account` button may open a working create modal or be omitted from the recording;
- sort control.

### Accounts table columns

- Account;
- Industry;
- Owner;
- Status;
- Plan;
- MRR;
- Open invoices;
- Last updated;
- Actions.

### Account row design

- circular initials/avatar;
- primary name and contact email on two lines;
- status pill;
- row hover highlight;
- explicit Edit action in overflow menu or trailing button.

### Account edit modal

Fields:

- Account name;
- Industry;
- Owner;
- Status;
- Plan;
- MRR;
- Primary contact name;
- Primary contact email.

Modal requirements:

- 600–680 px width;
- clean two-column field layout where appropriate;
- Cancel and Save changes actions;
- validation messages;
- save button loading state;
- after save: close modal, update row, show a small CRM toast;
- increment version on every save;
- do not display version as a primary table column because real CRMs would not expose it prominently;
- show version only inside a subtle developer/demo detail in the modal footer, e.g. `Record version 3`.

## 7.3 `/crm/invoices`

### Page controls

- title and invoice count;
- search input for invoice number/account;
- status filter chips;
- date filter;
- amount summary;
- `Create invoice` button.

### Invoice table columns

- Invoice;
- Account;
- Description;
- Amount;
- Status;
- Issued;
- Due;
- Last updated;
- Actions.

### Invoice edit modal

Fields:

- Invoice number: read-only;
- Account: select;
- Description;
- Amount;
- Status;
- Issued date;
- Due date.

The manual edit used in the undo-conflict demo must occur through this modal.

Example conflict setup:

1. Oubio marks `INV-2026-1047` as Paid.
2. Open CRM invoice modal.
3. Change amount from `$10,800` to `$11,250` and save.
4. The version increments again.
5. Oubio undo must be blocked because the record changed after its action.

---

# 8. Oubio Workspace UX

## 8.1 Product positioning inside the interface

Route:

```text
/workspace
```

Visible page label:

```text
Oubio Workspace
```

Short subtitle:

```text
Describe an outcome. Oubio prepares the interface and completes approved work.
```

Do not call it “chat”, “assistant”, “copilot”, or “conversation”.

## 8.2 Workspace layout

### Top bar

Left:

- Oubio wordmark;
- `Workspace` label;
- small green status dot with `Connected to Northstar CRM`.

Right:

- `Open CRM` button;
- History button with clock icon and badge count;
- overflow/settings icon if visually useful.

### Canvas area

The central Canvas takes all remaining vertical space above the command dock.

Requirements:

- max readable width around 1180–1280 px;
- centred inside the available shell;
- scroll vertically when surfaces exceed height;
- no chat transcript;
- no repeated user/assistant turns;
- latest request appears as a compact request pill in the surface header;
- one composed Canvas document is displayed at a time;
- History can restore an old receipt into the Canvas for inspection.

### Persistent command dock

Position near the bottom of the app shell, not browser viewport fixed outside it.

Visual style:

- white rounded rectangle;
- subtle shadow and border;
- height around 64–74 px;
- command input with placeholder: `Ask Oubio to find, create, update or review something…`;
- small keyboard hint `⌘ Enter` or `Ctrl Enter`;
- dark circular or rounded Run button with arrow icon;
- optional microphone icon is not required.

When planning:

- Run button becomes a progress indicator;
- input remains visible but disabled;
- show truthful stage label above dock, e.g. `Reviewing invoices…`.

### Initial empty state

The empty state should still look like a product surface.

Show:

- small Oubio mark/icon;
- title: `What would you like to accomplish?`;
- supporting text;
- four example task cards rather than plain chips:
  1. `Review pending invoices` — Table + metrics icon;
  2. `Compare receivables` — Chart icon;
  3. `Create an invoice` — Form icon;
  4. `Update a record safely` — Action icon.

Clicking a task card populates and submits the corresponding demo command.

## 8.3 Absolute anti-chat requirements

The implementation fails if it includes any of these:

- user message bubbles;
- assistant message bubbles;
- streaming paragraphs as the main result;
- assistant avatar;
- “Oubio is typing” text;
- markdown answer where a table or form is appropriate;
- a narrow chat column beside an otherwise static page.

All supported requests must resolve into registered UI surfaces.

---

# 9. Generative UI architecture

The model must never generate JSX, HTML, CSS or arbitrary component props.

Use this pipeline:

```text
Natural-language request
→ typed planner result
→ deterministic data query or action
→ deterministic Surface Composer
→ validated CanvasDocument
→ registered React components
```

The “generative” behaviour comes from dynamically composing the correct registered components for the user’s intent and live data.

## 9.1 Planner output

The planner selects an operation and structured arguments.

```ts
type PlannerResult =
  | {
      intent: "QUERY_INVOICES";
      operation: "list_invoices";
      arguments: {
        status?: "Draft" | "Pending" | "Overdue" | "Paid";
        minimumAmountCents?: number;
        accountName?: string;
      };
      presentationKey: "invoice_list" | "invoice_status_summary";
      humanReadable: string;
    }
  | {
      intent: "COMPARE_INVOICES";
      operation: "compare_invoice_statuses";
      arguments: {
        statuses: Array<"Draft" | "Pending" | "Overdue" | "Paid">;
      };
      presentationKey: "invoice_comparison";
      humanReadable: string;
    }
  | {
      intent: "CREATE_INVOICE_FORM";
      operation: "prepare_invoice_create";
      arguments: {
        accountName?: string;
        amountCents?: number;
        dueAt?: string;
        description?: string;
      };
      presentationKey: "invoice_create_form";
      humanReadable: string;
    }
  | {
      intent: "UPDATE_INVOICE";
      operation: "update_invoice";
      arguments: {
        invoiceNumber: string;
        changes: {
          amountCents?: number;
          status?: "Draft" | "Pending" | "Overdue" | "Paid";
          dueAt?: string;
          description?: string;
        };
      };
      presentationKey: "invoice_action_receipt";
      humanReadable: string;
    }
  | {
      intent: "DELETE_INVOICE";
      operation: "prepare_invoice_delete";
      arguments: {
        invoiceNumber: string;
      };
      presentationKey: "invoice_delete_confirmation";
      humanReadable: string;
    }
  | {
      intent: "UNDO";
      operation: "undo_last" | "undo_action";
      arguments: {
        actionLogId?: string;
      };
      presentationKey: "undo_result";
      humanReadable: string;
    }
  | {
      intent: "UNKNOWN";
      operation: "none";
      arguments: Record<string, never>;
      presentationKey: "unsupported";
      humanReadable: string;
    };
```

Use Zod discriminated unions to validate this output.

## 9.2 Canvas document schema

```ts
type CanvasDocument = {
  id: string;
  requestLabel: string;
  title: string;
  subtitle?: string;
  status: "READY" | "AWAITING_INPUT" | "AWAITING_CONFIRMATION" | "SUCCESS" | "REVIEW_REQUIRED" | "ERROR";
  blocks: CanvasBlock[];
  generatedAt: string;
};

type CanvasBlock =
  | MetricGridBlock
  | DataTableBlock
  | ChartBlock
  | FormBlock
  | ChangeReceiptBlock
  | DeleteReceiptBlock
  | DeleteConfirmationBlock
  | ManualReviewBlock
  | UndoReceiptBlock
  | EmptyStateBlock
  | UnsupportedBlock
  | ErrorBlock;
```

## 9.3 Registered block types

### `metric_grid`

Used for counts, totals and summary values.

```ts
type MetricGridBlock = {
  type: "metric_grid";
  id: string;
  columns: 2 | 3 | 4;
  metrics: Array<{
    label: string;
    value: string;
    supportingText?: string;
    semantic?: "neutral" | "positive" | "warning" | "danger" | "info";
    icon: "invoice" | "clock" | "dollar" | "account" | "trend";
  }>;
};
```

### `data_table`

```ts
type DataTableBlock = {
  type: "data_table";
  id: string;
  title?: string;
  subtitle?: string;
  columns: Array<{
    key: string;
    label: string;
    align?: "left" | "right";
    format?: "text" | "currency" | "date" | "status";
  }>;
  rows: Array<Record<string, string | number | null>>;
  emptyMessage: string;
  activeFilters?: Array<{
    key: string;
    label: string;
  }>;
  clearFiltersLabel?: string;
  footer?: {
    label: string;
    value: string;
  };
};
```

The table renderer must support:

- sticky header inside long results;
- polished status pills;
- account avatar initials;
- currency formatting;
- row hover state;
- up to 10 rows before internal pagination or a `View all` affordance;
- subtle row entrance animation;
- highlighted changed row after an update.

### `chart`

```ts
type ChartBlock = {
  type: "chart";
  id: string;
  title: string;
  subtitle?: string;
  chartType: "donut" | "bar" | "line";
  data: Array<Record<string, string | number>>;
  categoryKey: string;
  series: Array<{
    key: string;
    label: string;
    semantic: "info" | "positive" | "warning" | "danger" | "neutral";
  }>;
  summary?: string;
};
```

### `form`

```ts
type FormBlock = {
  type: "form";
  id: string;
  title: string;
  description?: string;
  operation: "create_invoice";
  fields: Array<{
    name: string;
    label: string;
    fieldType: "text" | "currency" | "date" | "select" | "textarea";
    required: boolean;
    value?: string | number;
    options?: Array<{ label: string; value: string }>;
    helpText?: string;
  }>;
  submitLabel: string;
  secondaryLabel?: string;
};
```

The rendered form must be a real controlled React form. The user can edit every prefilled value before submission.

### `change_receipt`

```ts
type ChangeReceiptBlock = {
  type: "change_receipt";
  id: string;
  semantic: "success";
  operation: "CREATE" | "UPDATE";
  title: string;
  entityType: "Invoice" | "Account";
  entityLabel: string;
  fields: Array<{
    label: string;
    before: string;
    after: string;
  }>;
  metadata: Array<{
    label: string;
    value: string;
  }>;
  actionLogId: string;
  undoAvailable: boolean;
};
```

Render as a structured success surface with:

- success icon;
- entity badge;
- before → after field values;
- timestamp;
- `Undo` primary/secondary action;
- `View in CRM` action.

### `delete_confirmation`

```ts
type DeleteConfirmationBlock = {
  type: "delete_confirmation";
  id: string;
  pendingActionId: string;
  title: string;
  warning: string;
  entityType: "Invoice" | "Account";
  entityLabel: string;
  summaryFields: Array<{
    label: string;
    value: string;
  }>;
  acknowledgementLabel: string;
  confirmLabel: string;
  cancelLabel: string;
  expiresAt: string;
};
```

The user must see only the meaningful record summary, not every database attribute.

For an invoice show:

- invoice number;
- account;
- amount;
- status;
- due date.

Requirements:

- destructive card with restrained red semantic border/background;
- unchecked acknowledgement checkbox by default;
- confirm button disabled until checkbox is checked;
- Cancel receives default focus;
- countdown or text `Confirmation expires in 5 minutes`;
- no execution until the exact pending action is confirmed.

### `manual_review`

```ts
type ManualReviewBlock = {
  type: "manual_review";
  id: string;
  title: string;
  explanation: string;
  entityType: "Invoice" | "Account";
  entityLabel: string;
  actionTimestamp: string;
  expectedVersion: number;
  currentVersion: number;
  comparison: {
    beforeOubio: Array<{ label: string; value: string }>;
    afterOubio: Array<{ label: string; value: string }>;
    currentRecord: Array<{ label: string; value: string }>;
  };
  changedAfterAction: Array<{
    field: string;
    oubioValue: string;
    currentValue: string;
  }>;
};
```

This is a key founder-demo surface. It must visually explain why Oubio refused to overwrite newer data.

Render:

- amber review icon;
- title: `Undo requires manual review`;
- concise explanation;
- three-column comparison on desktop:
  1. Before Oubio;
  2. After Oubio;
  3. Current CRM state;
- explicit changed-fields list;
- `Open invoice in CRM` button;
- no “force undo” button.

### `undo_receipt`

```ts
type UndoReceiptBlock = {
  type: "undo_receipt";
  id: string;
  title: string;
  entityType: "Invoice" | "Account";
  entityLabel: string;
  restoredFields: Array<{
    label: string;
    from: string;
    restoredTo: string;
  }>;
  actionLogId: string;
  restoredVersion: number;
  restoredAt: string;
};
```

Shows successful restoration and the restored field values. It must make clear that the original action is now reverted and cannot be undone again.

### `delete_receipt`

```ts
type DeleteReceiptBlock = {
  type: "delete_receipt";
  id: string;
  title: string;
  entityType: "Invoice" | "Account";
  entityLabel: string;
  summaryFields: Array<{ label: string; value: string }>;
  actionLogId: string;
  undoAvailable: boolean;
  prototypeNotice: string;
};
```

Use this after a confirmed local deletion. The prototype notice must explain that only this local database record may be restored and that production external side effects are not generally reversible.

### `empty_state`

```ts
type EmptyStateBlock = {
  type: "empty_state";
  id: string;
  title: string;
  description: string;
  tasks: Array<{
    label: string;
    description: string;
    icon: "table" | "chart" | "form" | "action";
    command: string;
  }>;
};
```

### `unsupported`

```ts
type UnsupportedBlock = {
  type: "unsupported";
  id: string;
  title: string;
  explanation: string;
  examples: string[];
  recoveryLabel: string;
};
```

Use an informational, non-error treatment. Do not imply that an unsupported request was executed.

### `error`

```ts
type ErrorBlock = {
  type: "error";
  id: string;
  code: string;
  title: string;
  explanation: string;
  recoveryLabel: string;
  retryable: boolean;
};
```

Use a structured error panel with a clear recovery CTA. Never dump a stack trace or raw model response.

For Scenario B, render `activeFilters` and `clearFiltersLabel` in the table surface header. For Scenario C, render `chart.summary` as a labelled `Computed insight` callout. These are registered renderer behaviours, not arbitrary composer markup.

---

# 10. Required generative-UI scenarios

Implement every scenario below. The two-minute video may use a subset, but all scenarios must work after a reset.

## Scenario A — Pending invoice query

User command:

```text
How many invoices are pending?
```

Planner result:

```json
{
  "intent": "QUERY_INVOICES",
  "operation": "list_invoices",
  "arguments": { "status": "Pending" },
  "presentationKey": "invoice_status_summary",
  "humanReadable": "Show pending invoices"
}
```

Canvas output must include:

1. Surface header:
   - title: `Pending invoices`;
   - subtitle summarising count and outstanding total.
2. Metric grid:
   - Pending invoices;
   - Pending amount;
   - Due within 14 days.
3. Invoice table filtered to Pending.
4. Footer total.

Do not render a text paragraph as the primary answer.

## Scenario B — Filtered receivables query

User command:

```text
Show overdue invoices above $5,000.
```

Canvas output:

- active filter chips: `Overdue`, `Amount > $5,000`;
- metric grid with count and total;
- filtered invoice table;
- compact `Clear filters` control;
- no text-only response.

## Scenario C — Analytical comparison

User command:

```text
Compare paid and overdue invoices this month.
```

Canvas output:

- two or three metric cards;
- bar or donut chart comparing Paid and Overdue amount/count;
- compact breakdown table below chart;
- concise insight as a labelled callout inside the surface, not a conversational paragraph.

Example callout:

```text
Overdue receivables represent 34.7% of this month’s invoiced amount.
```

The callout value must be computed from data.

## Scenario D — Generated invoice form

User command:

```text
Create an invoice for Northstar Labs for $8,500 due August 15 for onboarding support.
```

Canvas output:

- generated, prefilled invoice form;
- account select set to Northstar Labs;
- amount set to $8,500;
- due date set correctly;
- description set to `Onboarding support`;
- status defaults to Pending;
- issued date defaults to the calendar date returned by `getAppNow()`;
- button: `Create invoice`.

The user can change values before submission.

On submission:

- validate server-side;
- create invoice in a transaction;
- generate the invoice number deterministically inside the transaction by taking the greatest numeric suffix for `INV-2026-*` and adding one;
- write ActionLog;
- replace form with success receipt and invoice summary;
- show `Undo` because local record creation can be reversed in this prototype.

After a clean reset, the first generated number is `INV-2026-1055`. This prototype uses a single SQLite writer and does not need a production sequence service. If the unique insert conflicts, retry number allocation once inside a new transaction and otherwise render a structured error.

## Scenario E — Update with visual receipt

User command:

```text
Mark invoice INV-2026-1047 as paid.
```

Execution:

- resolve invoice;
- use expected version;
- update status to Paid;
- increment version;
- write ActionLog atomically.

Canvas output:

- success receipt;
- invoice identity and account;
- status diff: `Pending → Paid`;
- amount and due date context;
- `Undo` button;
- `View in CRM` button;
- updated invoice table row may appear below receipt for additional visual proof.

## Scenario F — Undo conflict after manual CRM edit

Sequence:

1. Run Scenario E.
2. Open `/crm/invoices`.
3. Edit `INV-2026-1047` through the modal.
4. Change amount from `$10,800` to `$11,250` and save.
5. Return to Workspace.
6. Enter:

```text
Undo the last invoice update.
```

Expected behaviour:

- current version does not match `versionAtExecution`;
- no data is overwritten;
- ActionLog status becomes `REVERT_BLOCKED`;
- Canvas renders the `manual_review` block;
- History entry changes to `Review required`.

The manual-review surface must explicitly show:

- before Oubio: Pending, $10,800;
- after Oubio: Paid, $10,800;
- current CRM state: Paid, $11,250;
- reason: the invoice changed after Oubio’s action.

Primary message:

```text
Oubio did not undo this action because doing so could overwrite a newer CRM change.
```

## Scenario G — Delete with exact HITL confirmation

User command:

```text
Delete invoice INV-2026-1052.
```

Expected behaviour:

1. Planner resolves the invoice.
2. Server creates a PendingAction.
3. Server hashes the exact resolved payload.
4. Canvas renders `delete_confirmation`.
5. Show:
   - Invoice: INV-2026-1052;
   - Account: Summit Freight;
   - Amount: $1,850;
   - Status: Pending;
   - Due: Aug 4, 2026.
6. Show checkbox:

```text
I understand this invoice will be removed from the CRM.
```

7. Confirm button remains disabled until checked.
8. Cancel performs no mutation and creates no ActionLog.
9. Confirm uses the pending action ID; do not call the planner again.
10. Server revalidates hash and expiry, deletes the record, stores snapshot, and writes ActionLog atomically.
11. Canvas renders a deletion receipt.

Prototype-only note:

```text
This local data deletion can be restored from History. External side effects are never undone.
```

---

# 11. LLM contract

## 11.1 Model responsibility

The model may only:

- classify intent;
- select one approved operation;
- extract structured arguments;
- resolve obvious invoice/account names using compact data supplied by the server;
- select one allowed `presentationKey`.

The model may not:

- execute mutations;
- write Prisma queries;
- write SQL;
- invent endpoints;
- return arbitrary UI;
- return prose as the main result;
- choose arbitrary component names;
- calculate trusted totals that the server can calculate;
- decide whether deletion needs confirmation.

## 11.2 Planning tool

Prefer provider-native structured tool calling.

Tool name:

```text
plan_oubio_request
```

The tool schema must match the `PlannerResult` discriminated union.

If the provider cannot guarantee tool output, parse JSON and validate with Zod. On failure, render `UnsupportedRequest` or retry once with a repair prompt.

## 11.3 Data supplied to the planner

For invoice commands provide only compact fields:

```text
invoiceNumber, accountName, amountCents, status, dueAt, version
```

For account commands provide:

```text
id, name, status, ownerName, plan, mrrCents, version
```

Do not include ActionLog snapshots or hidden database metadata in the prompt.

## 11.4 System prompt requirements

The prompt must state:

- return one structured operation only;
- choose only from allowed operations;
- if a record cannot be confidently resolved, return UNKNOWN;
- never produce URLs, SQL, code, HTML, JSX or markdown;
- do not claim execution occurred;
- use integer cents for money;
- server policy, not the model, decides confirmation and execution.

---

# 12. Deterministic surface composers

Create a server module such as:

```text
lib/canvas/composers.ts
```

Required functions:

```ts
composePendingInvoiceSurface(data): CanvasDocument
composeFilteredInvoiceSurface(data, filters): CanvasDocument
composeInvoiceComparisonSurface(data): CanvasDocument
composeInvoiceCreateFormSurface(prefill, accounts): CanvasDocument
composeActionReceipt(actionLog, entity): CanvasDocument
composeDeleteConfirmation(pendingAction, entity): CanvasDocument
composeManualReview(actionLog, current, snapshot): CanvasDocument
composeUndoReceipt(actionLog, restored): CanvasDocument
composeUnsupportedSurface(message): CanvasDocument
composeErrorSurface(message, recovery): CanvasDocument
```

The LLM does not directly compose these documents. It selects the presentation key, then deterministic server code builds the block data from trusted database results.

---

# 13. Execution and transaction rules

## 13.1 Update transaction

Use one Prisma transaction:

1. Read record and expected version.
2. Apply conditional update.
3. Confirm exactly one row was updated.
4. Write ActionLog with before/after snapshots and post-action version.
5. Return receipt data.

Never perform mutation and logging as separate unprotected operations.

## 13.2 Conditional update example

SQLite/Prisma implementation may use `updateMany`:

```ts
const result = await tx.invoice.updateMany({
  where: {
    id: invoice.id,
    version: invoice.version
  },
  data: {
    status: "Paid",
    version: invoice.version + 1
  }
});

if (result.count !== 1) {
  throw new ConflictError("The invoice changed before the action completed.");
}
```

Then read the new row and write the log in the same transaction.

## 13.3 Snapshot restrictions

When restoring, copy only mutable business fields.

Do not spread an entire stored Prisma object into `data`.

Invoice restore fields:

- accountId;
- amountCents;
- status;
- issuedAt;
- dueAt;
- description.

Database-managed fields such as `id`, `createdAt`, `updatedAt`, and prior `version` must not be blindly restored.

## 13.4 Delete pending-action security

The PendingAction must contain:

- exact target ID;
- exact entity type;
- expected entity version shown to the user;
- command;
- resolved payload;
- payload schema version;
- SHA-256 payload hash;
- 5-minute expiry;
- status.

Confirmation endpoint accepts only:

```json
{
  "pendingActionId": "...",
  "acknowledged": true
}
```

It then:

- loads the pending action;
- verifies PENDING state;
- verifies expiry;
- parses the stored payload through the versioned Zod schema;
- recalculates the hash from canonical JSON with stable key ordering;
- verifies the target still exists;
- verifies the target version still equals `expectedVersion`;
- conditionally claims the pending action so it cannot be confirmed twice;
- executes exactly the stored action;
- never calls the planner again.

Confirmation must run the conditional pending-action claim, conditional entity delete, ActionLog write and final `EXECUTED` status transition in one Prisma transaction. If the entity version changed after the confirmation surface was composed, do not delete it, mark the pending action `CANCELLED`, create no ActionLog, and render a structured `Record changed` recovery surface that prepares a fresh confirmation only after the user resubmits the delete request.

The payload hash protects the exact server-resolved confirmation payload. The expected-version comparison protects against a real record changing after the user saw that payload. Both checks are required.

---

# 14. Undo system

## 14.1 Update undo

1. Load ActionLog.
2. Require status `EXECUTED` and `undoAvailable = true`.
3. Load current record.
4. Compare current version with `versionAtExecution`.
5. If equal, restore mutable snapshot fields and increment version.
6. Mark log `REVERTED` in the same transaction.
7. Render UndoReceipt.
8. If unequal, mark `REVERT_BLOCKED`, do not mutate, render ManualReview.

## 14.2 Create undo

Delete the created record only when its current version still equals `versionAtExecution`.

If the record was edited after creation, block and require manual review.

## 14.3 Prototype delete restoration

The local prototype may restore a deleted invoice from its snapshot only when:

- no invoice with the same ID exists;
- no invoice with the same invoice number exists;
- required account still exists;
- ActionLog is still eligible.

If any condition fails, block restoration.

Do not imply this means arbitrary production deletion can always be undone.

When restoration succeeds, restore the original ID and invoice number, copy only the allowed business fields, and set `version` to the deleted snapshot version plus one.

## 14.4 Undo selection and retry rules

`undo_last` must select the newest ActionLog that:

- matches the requested entity type when one is stated;
- has the requested action type when one is stated;
- has `status = EXECUTED`;
- has `undoAvailable = true`.

For `Undo the last invoice update`, filter to `entityType = Invoice` and `actionType = UPDATE`. Do not undo a create or delete merely because it is newer.

An action in `REVERTED` or `REVERT_BLOCKED` cannot be automatically attempted again. A blocked action remains available for inspection through History and Manual Review, but there is no force-undo endpoint or UI.

---

# 15. History drawer specification

## 15.1 Trigger

Top-right button:

- clock/rotate icon;
- label `History`;
- badge showing count of persisted actions since the most recent demo reset. This remains stable across browser refreshes and is the prototype definition of “session”.

## 15.2 Drawer dimensions and motion

- desktop width: 420–460 px;
- slides from right in 220 ms;
- backdrop with light blur or translucent overlay;
- rounded left corners optional if drawer stays inside application shell;
- close button and Escape support.

## 15.3 Header

- title: `Action history`;
- subtitle: `Review and undo Oubio changes`;
- filter tabs:
  - All;
  - Executed;
  - Undone;
  - Review required.

## 15.4 History item card

Each item includes:

- semantic action icon;
- primary human-readable action;
- entity type and label;
- timestamp;
- status badge;
- compact diff summary;
- disclosure to view details;
- `Undo` button when eligible;
- `View in Canvas` button;
- disabled-state explanation when undo is unavailable.

Example executed item:

```text
Marked INV-2026-1047 as Paid
Invoice · Nova Retail
Pending → Paid
2 minutes ago                         Executed
[View] [Undo]
```

Example blocked item:

```text
Undo blocked for INV-2026-1047
Invoice · Nova Retail
The record changed after Oubio’s action
Just now                         Review required
[Review in Canvas]
```

## 15.5 Detail expansion

Expanded item may show:

- original request;
- affected fields;
- action timestamp;
- before/after values;
- action ID shortened;
- version at execution;
- undo status.

Do not display raw JSON.

## 15.6 History behaviour

- newest first;
- refresh after every action or undo;
- selecting `View in Canvas` closes drawer and renders the action’s receipt or review surface;
- History remains available regardless of the current Canvas document;
- already reverted actions cannot be reverted again.

---

# 16. API routes

## 16.1 CRM

| Method | Route | Purpose |
| :-- | :-- | :-- |
| GET | `/api/accounts` | List accounts with invoice aggregates. |
| GET | `/api/accounts/[id]` | Read account. |
| PATCH | `/api/accounts/[id]` | Manual CRM edit with version increment. |
| GET | `/api/invoices` | List/filter invoices. |
| GET | `/api/invoices/[id]` | Read invoice. |
| POST | `/api/invoices` | Create invoice. |
| PATCH | `/api/invoices/[id]` | Manual CRM edit with version increment. |
| DELETE | `/api/invoices/[id]` | Local CRM delete if needed. |
| GET | `/api/dashboard` | Computed dashboard metrics and recent items. |

## 16.2 Oubio

| Method | Route | Purpose |
| :-- | :-- | :-- |
| POST | `/api/oubio/plan` | Natural language → validated PlannerResult. No mutation. |
| POST | `/api/oubio/run` | Run safe query/update or prepare form/pending action. |
| POST | `/api/oubio/forms/invoice` | Submit generated invoice form. |
| POST | `/api/oubio/confirm/[pendingActionId]` | Confirm exact pending delete. |
| POST | `/api/oubio/cancel/[pendingActionId]` | Cancel pending action. |
| GET | `/api/oubio/history` | List action logs newest first. |
| POST | `/api/oubio/undo/[actionLogId]` | Version-checked undo. |
| GET | `/api/oubio/actions/[actionLogId]/surface` | Rebuild receipt/review surface for History. |

## 16.3 Response envelope

All routes return:

```ts
type ApiResponse<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: {
        code: string;
        message: string;
        recovery?: string;
      };
    };
```

Do not return unstructured error strings.

## 16.4 Planning and run request contract

`POST /api/oubio/plan` accepts:

```ts
type PlanRequest = {
  request: string;
};
```

It returns a validated `PlannerResult` for diagnostics and planner tests only. It never mutates data and its response is not an authorization token.

`POST /api/oubio/run` accepts the same `PlanRequest`. The server must:

1. normalize and length-limit the request;
2. use the deterministic parser when eligible;
3. otherwise call the configured planner exactly once;
4. validate the PlannerResult with Zod;
5. resolve current records and enforce server policy;
6. execute the query, safe single-record update, form preparation or pending-action preparation;
7. return a validated CanvasDocument.

The browser must not send a PlannerResult back to `/run` as trusted input. `/plan` and `/run` share an internal planning function rather than calling one HTTP route from the other.

Generated form submission accepts only the documented editable invoice fields. The server supplies the new ID, deterministic invoice number, initial version, created/updated timestamps and ActionLog metadata. Confirmation accepts only the pending action ID plus acknowledgement as defined in Section 13.4.

---

# 17. Frontend component inventory

## 17.1 Shared shell

```text
AppBackground
AppShell
IconSidebar
TopBar
PageHeader
SearchField
StatusBadge
MetricCard
DataTable
EmptyState
Toast
```

## 17.2 CRM

```text
DashboardMetricGrid
RevenueTrendChart
ReceivablesDonut
InvoiceStatusOverview
AttentionAccountList
RecentInvoiceTable
AccountsTable
InvoicesTable
EditAccountDialog
EditInvoiceDialog
```

## 17.3 Workspace

```text
WorkspaceHeader
CanvasViewport
CanvasSurfaceHeader
CanvasRenderer
CommandDock
ExampleTaskGrid
MetricGridSurface
DataTableSurface
ChartSurface
GeneratedFormSurface
ChangeReceiptSurface
DeleteConfirmationSurface
ManualReviewSurface
UndoReceiptSurface
UnsupportedSurface
ErrorSurface
HistoryDrawer
HistoryItem
HistoryDetails
PlanningStatus
```

Use one component per file when reasonable. Avoid a single 2,000-line page component.

---

# 18. State and refresh behaviour

Use a straightforward client data layer. React Query/TanStack Query is optional but recommended.

Required behaviours:

- CRM edits invalidate dashboard, account and invoice queries;
- Oubio mutations update or invalidate invoice data;
- History refreshes after action, undo, block or delete;
- returning from CRM to Workspace must not discard the current action receipt unless the user submits a new command;
- Workspace must re-fetch current entity state before undo;
- query surfaces use live database values, not stale seed constants.

Persist only the current Canvas reference in `sessionStorage`:

```ts
type PersistedCanvasReference =
  | { kind: "action"; actionLogId: string }
  | { kind: "pending"; pendingActionId: string };
```

- action receipts and review surfaces are rebuilt from the server route when Workspace remounts;
- pending confirmations are rebuilt only while the PendingAction is still PENDING and unexpired;
- query, chart and unsubmitted form documents do not need cross-route persistence;
- never store raw ActionLog snapshots, confirmation payloads or trusted planner results in browser storage;
- after a reset, a stale reference returns a typed `NOT_FOUND` response; the Workspace clears it automatically and renders the normal empty state.

---

# 19. Interaction and motion details

Use motion to make the demo feel polished, not theatrical.

## 19.1 Canvas transitions

When a new document appears:

- fade old surface to 0.6 opacity for ~100 ms;
- replace content;
- fade/translate new blocks upward 8 px over 180–220 ms;
- stagger multiple blocks by 40–60 ms.

## 19.2 Table update

After Oubio updates an invoice:

- briefly tint the affected row with `--green-soft`;
- animate status pill change;
- return to normal after 1.2 seconds.

## 19.3 Drawer

History drawer opens/closes in 200–240 ms.

## 19.4 Buttons

- visible hover and pressed states;
- loading spinner inside action button;
- destructive confirmation does not animate in an alarming way;
- respect `prefers-reduced-motion`.

---

# 20. Accessibility and quality requirements

- All controls keyboard accessible.
- Dialog focus trapped correctly.
- Escape closes dialogs/drawer except while a critical request is submitting.
- Visible focus rings.
- Table headers use semantic `<th>`.
- Status is not indicated by colour alone.
- Currency and dates have readable text equivalents.
- Dynamic Canvas update announced through a concise `aria-live` region.
- Checkbox label is clickable.
- Delete button disabled state is programmatically exposed.
- Minimum body text 14 px at recording size.
- Avoid low-contrast grey text.

---

# 21. Error and edge states

Implement polished UI states for:

- unsupported request;
- ambiguous invoice number;
- record not found;
- invalid amount/date;
- planner malformed output;
- conditional update conflict before execution;
- pending action expired;
- pending action already used;
- undo already completed;
- record deleted before undo;
- account relation missing during restore;
- database/API failure.

Every state must render a registered Canvas UI element with:

- title;
- concise explanation;
- recovery CTA;
- no raw exception.

---

# 22. Deterministic demo mode

The video must not fail because a model phrases or resolves a command unexpectedly.

Add:

```text
DEMO_MODE=true
```

When enabled, exact or semantically close versions of the required demo commands are routed through deterministic parsers before falling back to the model.

“Semantically close” must use small, explicit recognizers for the supported invoice scenarios: normalized case/whitespace, currency punctuation, known status synonyms and the exact seeded invoice-number format. Do not build a general natural-language engine. If no recognizer matches and no LLM is configured, return the registered unsupported surface.

Required deterministic commands:

```text
How many invoices are pending?
Show overdue invoices above $5,000.
Compare paid and overdue invoices this month.
Create an invoice for Northstar Labs for $8,500 due August 15 for onboarding support.
Mark invoice INV-2026-1047 as paid.
Undo the last invoice update.
Delete invoice INV-2026-1052.
```

This mode must still use the real database, actions, versions, logs, surfaces and undo logic. It only makes intent parsing deterministic.

When `DEMO_MODE=false`, use the configured LLM planner.

When `DEMO_MODE=true`, the seven required commands must work without any LLM API key. Non-demo requests may fall back to the configured planner when one is present.

---

# 23. Reset and recording utilities

Add:

```bash
npm run demo:reset
```

It must:

1. remove or reset the SQLite database;
2. apply migrations;
3. seed exact accounts and invoices;
4. clear ActionLog and PendingAction;
5. print a success summary.

Optional:

```bash
npm run demo:verify
```

It should programmatically verify:

- pending invoice count;
- overdue > $5,000 query result;
- target invoices exist with expected statuses/versions;
- no action logs exist after reset.

It must also verify all exact metrics listed in Section 6, the fixed demo clock, the first generated invoice number, update version increments, successful undo, blocked undo after a manual edit, pending-delete expiry/version binding, and that reset removes all ActionLog and PendingAction rows.

For the optional founder sandbox, expose a separate protected reset route only when `FOUNDER_SANDBOX=true`. Require `DEMO_RESET_TOKEN` through an owner-only control or header, use the same reset service as the CLI script, reject concurrent reset attempts, and never expose the token in client JavaScript. A public founder may exercise normal demo mutations but cannot reset the shared dataset unless the owner explicitly provides that control.

---

# 24. Recommended two-minute video script

The prototype supports more scenarios than can fit into two minutes. Use this primary sequence.

## 0:00–0:12 — Establish credibility

Show the polished CRM dashboard for 4–6 seconds:

- metric cards;
- charts;
- recent invoices;
- clean SaaS shell.

Narration:

> “This is a normal B2B CRM with accounts, invoices and its existing application interface.”

Click Oubio Workspace in the left rail.

## 0:12–0:34 — Query becomes a working interface

Command:

```text
How many invoices are pending?
```

Show:

- metrics;
- pending invoice table;
- amount total.

Narration:

> “Oubio does not answer with a paragraph. It creates the interface needed to inspect live product data.”

## 0:34–0:54 — Generative analytics

Command:

```text
Compare paid and overdue invoices this month.
```

Show metric cards + chart + computed callout.

Narration:

> “The Canvas changes for the task—tables when users need records, charts when they need analysis.”

## 0:54–1:15 — Governed action

Command:

```text
Mark invoice INV-2026-1047 as paid.
```

Show success receipt and diff.

Narration:

> “For approved actions, Oubio executes the change and produces a structured receipt with undo.”

## 1:15–1:39 — Conflict-safe undo

Open CRM, edit INV-2026-1047 amount to $11,250, save, return.

Command:

```text
Undo the last invoice update.
```

Show ManualReview surface.

Narration:

> “Because the record changed afterward, Oubio refuses to overwrite newer work and sends the action for manual review.”

## 1:39–1:56 — Human confirmation

Command:

```text
Delete invoice INV-2026-1052.
```

Show exact invoice summary, checkbox and Delete button. Check the box, but either confirm quickly or stop before clicking depending on pacing.

Narration:

> “Destructive actions are bound to the exact record and require explicit human confirmation.”

## 1:56–2:00 — End frame

```text
Oubio
The generative application workspace for SaaS.
From user intent to governed execution.
```

---

# 25. Secondary video/demo scenarios

Use these for founder calls or a longer product walkthrough:

- create invoice through generated form;
- filtered overdue table;
- successful undo from History;
- restore locally deleted invoice;
- open old action receipt from History;
- ambiguous request surface;
- expired confirmation surface.

---

# 26. Suggested repository structure

```text
app/
  layout.tsx
  page.tsx
  crm/
    page.tsx
    accounts/page.tsx
    invoices/page.tsx
  workspace/page.tsx
  api/
    dashboard/route.ts
    accounts/route.ts
    accounts/[id]/route.ts
    invoices/route.ts
    invoices/[id]/route.ts
    oubio/
      plan/route.ts
      run/route.ts
      forms/invoice/route.ts
      confirm/[pendingActionId]/route.ts
      cancel/[pendingActionId]/route.ts
      history/route.ts
      undo/[actionLogId]/route.ts
      actions/[actionLogId]/surface/route.ts

components/
  shell/
  crm/
  workspace/
  canvas/
  ui/

lib/
  db.ts
  money.ts
  dates.ts
  errors.ts
  demo-parser.ts
  planner/
    provider.ts
    schema.ts
    prompt.ts
  canvas/
    schema.ts
    composers.ts
  execution/
    invoices.ts
    undo.ts
    pending-actions.ts
    snapshots.ts
  queries/
    dashboard.ts
    invoices.ts
    accounts.ts

prisma/
  schema.prisma
  seed.ts

scripts/
  reset-demo.ts
  verify-demo.ts

docs/
  prototype-spec.md
```

---

# 27. Build order for the coding agent

## Milestone 0 — Contracts and invariants

- invoke `$strict-code-generation` and create the implementation checklist;
- define environment parsing for `DEMO_MODE`, `FOUNDER_SANDBOX`, `DEMO_NOW` and optional planner credentials;
- define and test all Zod schemas for PlannerResult, CanvasDocument, Canvas blocks, API envelopes and versioned snapshots;
- implement the shared clock, money and date-only helpers;
- document the `/plan` versus `/run` trust boundary;
- test the ActionLog and PendingAction state transitions as pure/domain logic where possible.

Do not begin UI work until the contracts compile and the deterministic values in Section 6 are executable assertions.

## Milestone 1 — Data and deterministic verification

- create Prisma schema;
- migration;
- exact seed data;
- dashboard query functions;
- reset and verify scripts;
- unit tests for totals and filters.

Do not proceed until target commands have deterministic database results.

## Milestone 2 — Shared shell and CRM

- gradient page background;
- app shell;
- icon sidebar;
- CRM dashboard;
- accounts page;
- invoices page;
- edit modals;
- version increments.

Review presentation before building Workspace. A weak CRM harms the whole video.

## Milestone 3 — Canvas architecture

- PlannerResult schema;
- CanvasDocument schema;
- CanvasRenderer;
- empty state;
- metric, table, chart and form blocks;
- deterministic demo parser;
- query scenarios A–D.

## Milestone 4 — Actions and receipts

- update transaction;
- create transaction;
- ActionLog;
- ChangeReceipt;
- History drawer;
- successful undo.

## Milestone 5 — Safety demonstrations

- PendingAction;
- payload hashing;
- delete confirmation;
- conflict-safe undo;
- ManualReview surface;
- expired/cancelled states.

## Milestone 6 — Polish

- motion;
- loading states;
- row highlight;
- responsive desktop refinements;
- accessibility;
- reset and run full recording script;
- remove visual inconsistencies and placeholder copy.

---

# 28. Acceptance criteria

## 28.1 CRM presentation

- [ ] CRM visually resembles a credible modern SaaS.
- [ ] Dashboard has four computed metric cards.
- [ ] Dashboard has at least two polished charts.
- [ ] Dashboard has recent invoices and accounts needing attention.
- [ ] Accounts and invoices have dedicated tables.
- [ ] Rows are editable through polished modals.
- [ ] Manual invoice edit increments version.
- [ ] No page looks like a default scaffold or plain database table.

## 28.2 Workspace presentation

- [ ] Workspace uses full-page Canvas real estate.
- [ ] No chat bubbles or assistant transcript exist.
- [ ] Empty state uses task cards.
- [ ] Command dock is visually polished.
- [ ] All supported responses render registered UI blocks.
- [ ] Tables, forms, charts, receipts and review panels have distinct layouts.
- [ ] Workspace looks like a product, not a thin model wrapper.

## 28.3 Query and generative UI

- [ ] Pending invoice question renders metrics + table.
- [ ] Filtered overdue question renders filters + metrics + table.
- [ ] Comparison question renders metrics + chart + breakdown.
- [ ] Create request renders an editable prefilled form.
- [ ] “This month” and relative-date metrics use `getAppNow()` and exact seeded issue dates.
- [ ] No supported query returns only prose.

## 28.4 Actions and safety

- [ ] Update uses deterministic code and a transaction.
- [ ] Update renders a structured change receipt.
- [ ] History records the action.
- [ ] Safe undo works when version matches.
- [ ] Manual edit causes undo conflict.
- [ ] Conflict renders ManualReview UI and does not overwrite data.
- [ ] Delete renders exact entity summary.
- [ ] Delete requires checkbox and confirmation.
- [ ] Confirmation executes stored pending action without replanning.
- [ ] Confirmation refuses to delete when the record version changed after the preview.
- [ ] Cancel makes no mutation and writes no ActionLog.

## 28.5 Reliability

- [ ] `npm run demo:reset` returns the prototype to the exact starting state.
- [ ] All primary video commands work with `DEMO_MODE=true`.
- [ ] All primary video commands work through LLM planning when correctly understood.
- [ ] Errors render structured surfaces.
- [ ] No raw model output, stack trace or JSON is visible to users.
- [ ] Returning from CRM restores the latest persisted action or pending-confirmation surface.
- [ ] Stale persisted Canvas references clear safely after reset.
- [ ] `DEMO_MODE=true` works without an LLM API key for all seven required commands.
- [ ] The optional founder-sandbox profile uses the same application, a persistent writable disk and a protected owner reset; no production or concurrency-isolation claim is shown.

---

# 29. Instructions for CLI coding agents

A coding agent must invoke `$strict-code-generation` before generating or editing implementation code and follow its complete standards reference. The skill is the governing code-quality policy; this specification remains the governing product and architecture policy. If a stack-specific rule in the skill conflicts with an explicit Oubio choice, follow this specification, preserve the skill's universal quality requirements, and record the resolved conflict in the implementation checklist. Do not silently ignore either source.

A CLI implementation agent must obey these rules:

1. Read this entire file before editing code.
2. Create a short implementation checklist and execute milestone by milestone.
3. Do not redesign the architecture without documenting the reason.
4. Do not replace the Canvas with a chat UI.
5. Do not simplify the CRM into one plain table.
6. Do not hardcode dashboard metric values.
7. Do not allow model output to mutate the database directly.
8. Do not use arbitrary model-generated component names or JSX.
9. Use Zod at every model and API boundary.
10. Use Prisma transactions for action + ActionLog writes.
11. Use optimistic concurrency for updates and undo.
12. Do not use `any` for core planner, Canvas, action or database contracts.
13. Do not expose raw snapshots or internal IDs in primary UI.
14. Keep demo commands deterministic under `DEMO_MODE=true`.
15. Run lint, typecheck, unit tests and `demo:verify` before declaring completion.
16. Compare the finished visual hierarchy against Sections 3, 7 and 8; functionality alone is not completion.

---

# 30. Definition of done

The prototype is complete only when a viewer can watch the two-minute script without explanation and understand all of the following:

- the CRM is a credible existing SaaS application;
- Oubio is a separate generative operating workspace;
- Oubio renders task-specific UI instead of chatbot text;
- Oubio can query live application data;
- Oubio can render tables, metrics, charts and forms;
- Oubio can execute approved changes;
- Oubio shows structured receipts and history;
- Oubio requires explicit confirmation for deletion;
- Oubio can undo supported actions;
- Oubio refuses unsafe undo when a human has changed the record afterward.

The final impression should be:

> **This is an application layer that completes work, not another AI chat box.**
