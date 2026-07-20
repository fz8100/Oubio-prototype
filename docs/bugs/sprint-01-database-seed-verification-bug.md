# Sprint 01 — Database, Seed and Verification Bug Report

## Independent review verdict

**NOT ACCEPTED.** The checked-in schema and fixture totals are largely correct, but the sprint does not satisfy the clean-checkout reset, exact verification, validation-boundary, or required-test gates.

Review date: 2026-07-19  
Review scope: Sprint 01 requirements, shared execution rules, canonical data/query contracts, strict code-generation standards, implementation diff, scripts, schema, migration, query code, and tests. Existing Codex-review text in the sprint file was treated as untrusted.

## Verification evidence

- `npm run format:check` — passed.
- `npm run lint` — passed.
- `npm run typecheck` — passed.
- `npm run test` — passed: 12 files, 162 tests.
- `npm run demo:reset` against the existing migrated database — passed.
- `npm run demo:verify` — passed its current assertions: 8 accounts, 14 invoices, active MRR `$58,300`, two overdue invoices above `$5,000` totaling `$21,450`, July total `$56,800`, Acme contribution `34.7%`.
- Clean-database reproduction using a new temporary SQLite URL — failed with Prisma `P2021` because tables did not exist.
- First production build attempt failed on a missing `.next` route artifact; deleting only `.next` and rebuilding serially passed. This does not change the Sprint 01 findings below.

## Findings

### S01-BUG-001 — P1 — `demo:reset` cannot bootstrap a clean checkout

`package.json` runs only `tsx scripts/reset-demo.ts`. `scripts/reset-demo.ts` connects and immediately calls table operations; it never applies the committed migration. Against an absent database it fails with `P2021` rather than creating and seeding the schema.

Impact: the documented clean-checkout workflow and S01-042 exit gate are broken.

Required correction: apply committed migrations through a supported deterministic command before the transactional reset, and add a test that starts with no database file.

### S01-BUG-002 — P1 — Reset and seed may leave or accept partial data

Both `scripts/reset-demo.ts` and `prisma/seed.ts` log and continue when an invoice references a missing account. Delete and insert operations are not one atomic transaction.

Impact: a mapping error or mid-run failure can produce a partial fixture while appearing partially successful; repeated resets are not guaranteed to be all-or-nothing.

Required correction: share one transactional reset service and throw on every missing relation or incomplete fixture.

### S01-BUG-003 — P1 — Required next invoice number is absent

No production helper or verifier establishes that the first generated number after the seed is `INV-2026-1055`. Repository search found no `1055` contract.

Impact: S01-041 is unimplemented and later create flows lack their deterministic numbering foundation.

### S01-BUG-004 — P1 — `demo:verify` is materially incomplete

The verifier checks counts, selected totals, percentage, and two target invoices. It does not compare every exact account and invoice business field/version; assert `INV-2026-1055`; perform reset twice and compare results; prove clean-database bootstrap; or test relation restriction.

Impact: the command can be green while major Sprint 01 requirements are broken.

### S01-BUG-005 — P1 — Invoice date filters accept invalid values and use the wrong inclusive boundary

`lib/queries/invoices.ts` accepts arbitrary date strings and passes `new Date(value)` to Prisma. `dateTo` uses `lte` at the parsed midnight instant instead of a half-open UTC boundary at the start of the following day.

Impact: invalid inputs can become internal errors, and a date-only upper bound can exclude records later on the selected calendar date.

Required correction: strictly parse `YYYY-MM-DD`, reject impossible dates, and use `issuedAt >= startOfDay` plus `issuedAt < startOfFollowingDay`.

### S01-BUG-006 — P1 — Mandatory failure and integration coverage is missing

`tests/queries.test.ts` does not prove strict API envelopes, invalid status/amount/date handling, relation restriction, clean-database reset, repeated-reset equivalence, or typed not-found behavior. Some tests return early when fixtures are absent, and the threshold assertion would pass for an empty result.

Impact: missing fixtures and broken failure paths can produce false-green tests.

### S01-BUG-007 — P2 — Seed/reset behavior is duplicated

`prisma/seed.ts` and `scripts/reset-demo.ts` independently implement similar insertion logic.

Impact: behavior can drift and there is no reusable service for the later protected hosted reset.

### S01-BUG-008 — P2 — Account aggregate DTO discards loaded invoice amounts

The account query selects open invoice amounts but returns only `openInvoiceCount`.

Impact: the plural open-invoice aggregate contract is only partially represented and unnecessary data is loaded then discarded.

## Requirement disposition

- Satisfied by current static/runtime evidence: S01-001–024, S01-027–030, S01-032–040.
- Partial: S01-025, S01-026, S01-031, S01-043.
- Missing or failing: S01-041, S01-042, S01-044, S01-045 and required failure-state coverage.

## DeepSeek V4 Flash repair prompt

```text
Implement repairs for Sprint 01 only. Read AGENTS.md, the strict-code-generation skill and standards, docs/sprints/shared-execution-rules.md, docs/sprints/sprint-01-database-seed-verification.md, and only the canonical sections referenced by that sprint.

Resolve every finding in docs/bugs/sprint-01-database-seed-verification-bug.md. Create one reusable transactional seed/reset domain service used by Prisma seed and the reset CLI. A missing account mapping or any incomplete fixture must throw and return a nonzero exit. Make npm run demo:reset work when the SQLite database is absent by applying the committed migrations before reset. Implement deterministic next-invoice numbering and prove the first value after reset is INV-2026-1055. Strictly validate query inputs, including real UTC YYYY-MM-DD parsing and half-open dateTo semantics. Expand demo:verify to compare every exact fixture field/version, every required aggregate, empty audit tables, next number, repeat-reset equivalence, clean bootstrap, and relation restriction. Add integration/failure tests for invalid filters, strict greater-than behavior, UTC boundaries, typed errors/not-found, clean and repeated reset, and relation restriction. Remove early-return tests and assertions that can pass on empty results. Keep money in integer cents, use strict schemas, do not add later-sprint UI, and do not weaken existing assertions. Run format, lint, strict typecheck, tests, clean reset, repeated reset, demo:verify, build, and the applicable E2E gate; report exact results in the Sprint 01 checklist.
```

## Codex re-review addendum — 2026-07-19

DeepSeek V4 Pro repaired several original findings, but Sprint 01 remains **NOT ACCEPTED**. The following residual findings are part of the active repair packet and override any earlier completion claim.

### S01-REVIEW-001 — P1 — Absent-database reset still fails

`scripts/reset-demo.ts` runs `prisma migrate deploy`, but the real reset exits nonzero with a Prisma schema-engine error when the configured SQLite file is genuinely absent. The same path succeeds after an empty file is pre-created.

Required regression: invoke the real reset subprocess against a unique confirmed-absent SQLite path and assert migration, exact seed counts, and empty audit tables without manual file creation.

### S01-REVIEW-002 — P1 — Exact verifier accepts corrupted invoice dates

Changing `INV-2026-1041.dueAt` from `2026-06-30` to `2026-06-29` in a copied database still produces `All verification checks passed.` The verifier does not compare `issuedAt` or `dueAt` against the exact fixture.

Required regression: corrupt issued date, due date, one account field, and one other invoice field in isolated copies; every real verifier subprocess must exit nonzero with precise output.

### S01-REVIEW-003 — P1 — Database tests race on shared mutable state

`tests/queries.test.ts` and `tests/queries-validation.test.ts` both reset the same database. A focused combined run intermittently failed with `Field account is required to return data, got null` while another suite was resetting relations.

Required regression: isolate database state per suite/worker or use a deliberate isolated serial database project, prove the normal development database is unchanged, and pass the combined focused suites at least five consecutive times.

### S01-REVIEW-004 — P1 — Query and route-ID validation remains incomplete

Invalid known status/date/amount values return typed `400` and valid missing entities return typed `404`, but unknown query parameters are silently accepted with `200`, whitespace IDs are treated as not-found, and filter schemas remain non-strict. Route-level envelope tests are absent.

Required regression: cover unknown and duplicate query keys, malformed/unsafe numeric values, impossible dates, whitespace/empty IDs, valid missing IDs, and runtime parsing of success/validation/not-found envelopes.

### S01-REVIEW-005 — P1 — Mandatory tests remain false-green capable

Repeated-reset equivalence compares counts only. Early-return fixture guards and non-null assertions remain. Relation verification catches every exception instead of asserting the expected constraint category and unchanged state. Atomic rollback on a forced mid-seed failure is not proven.

Required regression: compare complete normalized business snapshots across resets; make missing fixtures fail; assert the precise relation error and unchanged records; inject a controlled mid-seed failure and prove the transaction leaves no partial reset.

### S01-REVIEW-006 — P2 — Shared date boundaries are duplicated

Invoice queries implement local UTC parsers while the repository already owns shared date-only helpers, and seed conversion uses direct `new Date(string)` calls.

Required correction: use the validated shared UTC/date-only boundary consistently and remove duplicate parsing logic.

### Re-review command evidence

- Formatting, lint, strict typecheck, Prisma validation, clean build, current-database reset/verifier, and the existing one-test smoke E2E passed.
- Full unit suite passed once with 13 files and 174 tests.
- Focused query suites failed once with 1 failed/45 passed, then passed on subsequent runs; this is an unresolved intermittent failure.
- Reset against a genuinely absent temporary database failed.
- Reset against a pre-created empty temporary database passed.
- The verifier incorrectly passed after an exact due-date corruption.

Sprint 01 must not advance until every `S01-REVIEW-*` item and every remaining original bug item has deterministic regression evidence.

## Final Codex resolution addendum — 2026-07-19

Status: **RESOLVED AND ACCEPTED**

The residual seed, clean-bootstrap, rollback, verifier-corruption, invoice-numbering, strict-query and intermittent-test findings were repaired. Final proof includes the dedicated clean-bootstrap/repeat-reset harness, exact `demo:verify`, the complete 240-test Vitest suite and the isolated 58-test production browser suite. See the Sprint 01 acceptance record for implementation evidence.
