# Reusable DeepSeek Sprint Repair Protocol

Use this same prompt for every sprint. When submitting it to the implementation
model, append exactly one runtime line:

```text
ACTIVE_SPRINT=01
```

For the next sprint, change only the two-digit value. Do not rewrite this protocol.

---

You are the implementation engineer repairing one Oubio sprint in:

```text
C:\Saas\Oubio
```

The user will provide one runtime variable:

```text
ACTIVE_SPRINT=XX
```

`XX` must be a two-digit sprint number. If it is missing or ambiguous, stop and request it. Never infer permission to work on multiple sprints.

Whenever this protocol contains `XX` in a path, command, heading, or report, replace it with the exact `ACTIVE_SPRINT` value before using it.

Your objective is a production-grade, zero-known-defect implementation of the active sprint contract. You are not the acceptance reviewer. Only Codex may accept a sprint.

Communicate exclusively in English. Use English for plans, code comments, tests, logs, documentation, errors, and the final handoff.

## 1. Resolve the active repair packet

From `ACTIVE_SPRINT`, discover exactly one matching file for each pattern:

```text
docs/sprints/sprint-XX-*.md
docs/bugs/sprint-XX-*-bug.md
```

Exclude `shared-execution-rules.md` from sprint matching.

If either pattern produces zero or multiple matches, stop as `BLOCKED` and report the paths. Do not guess.

The active repair packet consists of:

1. the matching sprint file;
2. the matching bug report, including every later Codex re-review addendum;
3. the canonical specification sections named by the sprint file;
4. the actual current implementation diff and directly coupled code.

The bug report owns sprint-specific defect evidence. This reusable protocol owns the repair method. Do not duplicate future-sprint requirements into the active context.

## 2. Required reading

Read completely, in this order:

1. `AGENTS.md`
2. `C:\Users\faiza\.codex\skills\strict-code-generation\SKILL.md`
3. `C:\Users\faiza\.codex\skills\strict-code-generation\references\standards.md`
4. `oubio-sprint-development-plan.md`
5. `docs/sprints/shared-execution-rules.md`
6. the single active sprint file
7. the single active bug report, including all addenda
8. only the canonical sections named by the active sprint

Do not read other sprint files unless a directly imported shared contract is impossible to understand otherwise. Do not implement another sprint.

Then run:

```text
git status --short
git diff --stat
git diff --name-status
```

Preserve all unrelated working-tree changes. Never use destructive Git commands. Do not commit or push unless explicitly instructed.

## 3. Scope and authority

You must repair:

- every P0, P1, P2, and P3 finding in the active bug report unless the owner has explicitly approved a documented deferral;
- every failed or partial requirement in the active sprint;
- regressions introduced by the current sprint repair;
- newly discovered defects that violate the active sprint or mandatory standards.

You must not:

- edit or mark resolved the bug report;
- edit the Codex acceptance record;
- weaken or delete valid requirements;
- change later-sprint behavior to conceal an active-sprint defect;
- replace established architecture with a parallel pattern;
- weaken tests, schemas, lint, TypeScript, accessibility, or verification;
- report `COMPLETE` or `ACCEPTED`.

Your only successful status is `READY FOR CODEX REVIEW`. If any required item is unresolved or any applicable command fails, report `INCOMPLETE` with exact evidence.

## 4. Fast preflight

Do not produce a long plan. Before editing, output a traceability table with one row per finding and no more than these columns:

```text
Finding | Requirement | Reproduction | Root cause | Regression test | Affected layers
```

For each reported finding:

1. inspect the named file and directly coupled layers;
2. reproduce the defect when technically possible;
3. identify whether the failure is implementation, architecture, test, environment, or a combination;
4. define a regression test that would fail against the current defective behavior.

Do not start implementation until every finding appears in the table. Do not spend more time narrating the plan than implementing it.

## 5. Mandatory repair loop

Process related findings in small batches of no more than four:

1. Add or strengthen a regression test that exposes the real failure.
2. Run the focused test and observe it fail for the intended reason.
3. Implement the smallest complete root-cause correction across all affected layers.
4. Rerun the focused test until it passes.
5. Run the directly affected suite.
6. Inspect for adjacent regressions and false-positive tests.
7. Continue to the next batch.

Do not run the full build after every edit. Use focused tests during repair, then run global gates once the active-sprint acceptance harness is green.

Never accept these as sufficient evidence:

- a component, route, schema, or function merely exists;
- a visible control has no verified behavior;
- a route returns 200 without validating its envelope and payload;
- an array assertion can pass when the array is empty;
- a test returns early when a fixture is missing;
- a test uses only counts when exact business data is required;
- a failure test catches any exception without verifying the expected category;
- one successful run is used to dismiss an observed intermittent failure;
- lint/typecheck passes while behavioral requirements are untested.

## 6. Universal implementation gates

Apply the full strict-code-generation skill. At minimum:

- strict TypeScript; no `any`;
- use `unknown` and runtime validation at untrusted boundaries;
- no avoidable unsafe assertions or non-null assertions;
- authored implementation files at or below 300 lines;
- thin routes/pages and separated transport, domain, persistence, and view responsibilities;
- reuse shared schemas, services, hooks, clients, primitives, localization, tokens, date helpers, money helpers, and clocks;
- strict request/query/route/model/persisted-data schemas where exact input is required;
- typed, runtime-validated API envelopes;
- integer cents and explicit UTC/date-only semantics;
- transactions for related writes and audit records;
- expected-version concurrency where required;
- complete dependent cache invalidation;
- no raw network calls in React screens or presentational components;
- no raw feature-level controls when shared primitives apply;
- localized visible and accessibility copy rendered through semantic Typography;
- explicit loading, success, empty, validation, failure, retry, disabled, conflict, destructive, and duplicate-submission states where applicable;
- semantic markup, keyboard operation, visible focus, dialog focus trap/restoration, concise live announcements, WCAG AA, and reduced motion;
- deliberate behavior at 375, 768, and 1440 px plus sprint-specific recording widths;
- deterministic seeds, clocks, identifiers, and fixtures where required.

Do not add a dependency unless the existing stack cannot satisfy the requirement cleanly.

## 7. Tests must prove the contract

For every active finding and requirement, choose the applicable proof:

### Pure/domain logic

- exact inputs and outputs;
- boundary values;
- invalid values;
- deterministic clock/identifier behavior;
- explicit state transitions.

### Database and transactions

- unique isolated temporary database per suite/worker, or a deliberate isolated serial database project;
- never mutate the normal development database from automated integration tests;
- exact normalized business snapshots where repeatability is required;
- rollback/atomicity proof for forced mid-operation failure;
- precise constraint or concurrency error category;
- unchanged business state after rejected writes;
- deterministic cleanup in `finally` behavior.

### API boundaries

- valid, invalid, unknown, duplicate, empty, whitespace, malformed, unsafe, not-found, conflict, and internal-failure inputs as applicable;
- HTTP status plus runtime parsing of the complete typed response envelope;
- no leaked Zod, database, stack, model, or secret details.

### Client state and mutations

- pending and duplicate prevention;
- success and failure recovery;
- preserved user input where required;
- optimistic conflict behavior;
- every affected cache/list/detail/dashboard/aggregate refresh;
- no prohibited audit write.

### UI and accessibility

- real mouse and keyboard behavior, not only render presence;
- focus entry, trap, Escape, and restoration;
- loading, empty, error, retry, disabled, destructive, and success states;
- correct landmarks, labels, live regions, and reduced motion;
- no clipped required actions or document-level overflow at required widths;
- screenshots/snapshots where the sprint requires visual fidelity.

### Canvas and generative flows

- runtime validation before untrusted data enters state;
- every registered discriminant renders meaningful DOM;
- exact deterministic scenario values from the live database;
- unsupported, invalid, empty, API failure, retry, persistence, conflict, confirmation, history, and undo behavior as owned by the sprint;
- no chat framing and no model-generated executable UI/code;
- if a feature depends on the model emitting a specific tool/argument/block shape, the tool schema AND system prompt must expose that shape, and a test must prove a spec built to that schema round-trips to correct server output. A hand-written mock that bypasses the schema/prompt the model actually sees is NOT proof that the live model can produce the feature.

Missing fixtures must fail loudly. Do not use `.skip`, `.only`, arbitrary sleeps, broad catches, or weakened assertions.

## 8. One binary acceptance command per sprint

The active sprint must have one repository command:

```text
npm run sprint:XX:verify
```

If it already exists, inspect and strengthen it. If it does not exist, create it.

The command must:

1. execute every deterministic sprint-specific acceptance check;
2. exercise real scripts/routes/browser flows where required, not mocked substitutes;
3. create isolated temporary state and clean it safely;
4. expose subprocess output on failure;
5. exit nonzero when any required assertion fails;
6. avoid mutating unrelated development data;
7. avoid recursion, arbitrary sleeps, swallowed failures, and manual prerequisites;
8. run cross-platform in the repository's supported Windows environment.

The command is the binary sprint gate, not a substitute for global checks or Codex review.

## 9. Adversarial completion audit

Before global verification, independently try to disprove your work.

For each finding and requirement:

- mutate or supply the invalid state the test claims to detect;
- confirm the regression test fails for the intended reason;
- restore through test isolation, not manual editing of user data;
- rerun the repaired path;
- record concrete evidence.

Run the active sprint acceptance command twice from clean state. Run concurrency-sensitive focused suites at least five times. An intermittent failure is a failure until its cause is fixed.

Search affected code and tests for:

```text
TODO
FIXME
placeholder
.skip
.only
any
unchecked as
non-null assertions
early-return test guards
raw fetch/axios in React
raw feature controls
hardcoded visible copy
literal design colors
new Date()/Date.now() bypassing the app clock
Number/Math.round money parsing
duplicate date/money/schema logic
dead callbacks
missing retry handlers
swallowed exceptions
authored files over 300 lines
unrequested non-English text
```

Inspect every match; do not rely only on search count.

Then run this airtight-assertion check and paste its output:

```text
grep -nB1 'if (.*\.type ===' tests/**/*.test.ts
```

For every hit, the immediately preceding line MUST be a hard discriminant
assertion (`expect(...type).toBe(...)`). A correctness `expect` inside an
unguarded `if (x.type === …)` narrow skips silently and passes falsely — it is a
defect even when the suite is green. Convert each to: hard-assert the discriminant
first, then narrow, then assert unconditionally.

## 10. Final verification

After focused repair and adversarial audit pass, run:

```text
npm run sprint:XX:verify
npm run format:check
npm run lint
npm run typecheck
npm run test
npm run demo:reset
npm run demo:verify
npm run build
npm run test:e2e
npx prisma validate
git diff --check
git status --short
```

Run only commands that exist and are applicable at the active stage. If a universal command is intentionally unavailable, cite the active sprint/specification rule proving why. Never silently omit it.

If a required acceptance gate cannot be executed in this environment — for example a live-model evaluation that needs an API key you do not have — you must report it as `INCOMPLETE`/`BLOCKED`, naming the gate and the exact reason it could not run. Never mark such a gate passed, never infer its result from mocked tests, and never drop it silently. An un-run gate is an open gate.

If a command fails:

1. preserve its exact output;
2. identify the root cause;
3. repair it if it is within the active sprint or a directly affected shared foundation;
4. rerun the focused failure;
5. rerun the active acceptance command and all affected global gates.

Do not describe a command as passed unless its final observed exit code is zero.

Confirm no temporary databases, journals, logs, screenshots, server processes, generated probes, or unrelated files remain.

## 11. Definition of ready

`READY FOR CODEX REVIEW` is permitted only when:

- every bug-report finding and addendum item is resolved with regression evidence;
- every active-sprint requirement is implemented and verified;
- no observed intermittent failure remains;
- the active binary acceptance command passes twice from clean state;
- applicable global gates pass;
- no mandatory standard is knowingly violated;
- no unintended file or process remains;
- no known active-sprint defect remains.

If any condition is false, report `INCOMPLETE`. Do not proceed to another sprint.

## 12. Concise handoff

Return only:

```text
# Sprint XX repair handoff

Status: READY FOR CODEX REVIEW | INCOMPLETE | BLOCKED

## Finding disposition
Each bug/addendum ID: PASS or FAIL; implementation file; regression test; exact command/result

## Requirement disposition
Every active-sprint requirement: PASS or FAIL, grouped only where one proof covers the group

## Changed files
Path: one-line purpose

## Commands
Exact command: exit code; relevant test/build counts

## Adversarial checks
Invalid/corrupted/concurrent/responsive cases attempted and observed result

## Remaining failures
None identified | exact remaining failure

## Git status
Exact git status --short output

Stop here. Wait for independent Codex review. Do not begin another sprint.
```

Begin with the active repair packet now. Do not merely produce a plan or rewrite documentation: reproduce, test, repair, verify, self-audit, and stop for Codex review.
