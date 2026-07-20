# Sprint 01 — Database, Exact Seed and Deterministic Verification

## DeepSeek instruction

Implement only this sprint after Sprint 00 is accepted. Read `shared-execution-rules.md`. Do not start CRM page UI.

## Objective

Create the shared SQLite truth, exact deterministic data, query modules, reset script and executable seed assertions required by every later flow.

## Canonical specification sections

Sections 5, 6, 13.3, 16.1, 22 and 23.

## Dependencies

Sprint 00 contracts, environment, money/date helpers and test tooling.

## Prisma model requirements

- [ ] `S01-001` Account: id, name, industry, ownerName, status, plan, mrrCents, contactName, contactEmail, version, createdAt, updatedAt and invoices relation.
- [ ] `S01-002` Account defaults: status Active, plan Growth, mrrCents 0, version 1.
- [ ] `S01-003` Invoice: id, unique invoiceNumber, accountId, amountCents, status, issuedAt, dueAt, description, version, createdAt, updatedAt and account relation.
- [ ] `S01-004` Invoice defaults: status Pending and version 1.
- [ ] `S01-005` Invoice relation uses `onDelete: Restrict`.
- [ ] `S01-006` ActionLog fields: id, command, actionType, entityType, targetId, entityLabel, optional beforeState/afterState, optional versionAtExecution, status, undoAvailable, optional failureReason, createdAt and optional revertedAt; statuses EXECUTED, REVERTED, REVERT_BLOCKED, FAILED.
- [ ] `S01-007` PendingAction has target identity, expectedVersion, resolvedPayload, payloadHash, payloadSchemaVersion, PENDING/CONFIRMED/CANCELLED/EXPIRED/EXECUTED status, expiry and timestamps.
- [ ] `S01-008` Create migration and development-safe Prisma singleton.

## Exact accounts

Seed exactly:

| Account | Industry | Owner | Status | Plan | MRR | Contact | Email |
| :-- | :-- | :-- | :-- | :-- | --: | :-- | :-- |
| Acme Robotics | Manufacturing | Maya Chen | Active | Scale | $12,500 | Olivia Brooks | olivia@acmerobotics.example |
| Northstar Labs | Analytics | Liam Patel | Active | Growth | $7,800 | Ethan Cole | ethan@northstarlabs.example |
| Harbor Health Systems | Health Admin | Maya Chen | At Risk | Scale | $15,200 | Ava Morgan | ava@harborhealth.example |
| Summit Freight | Logistics | Noah Williams | Active | Growth | $6,400 | Lucas Reed | lucas@summitfreight.example |
| BrightBridge Studio | Agency | Sophia Kim | Lead | Starter | $1,900 | Emma Stone | emma@brightbridge.example |
| Orbit Foods | Food Distribution | Liam Patel | Active | Growth | $5,600 | Mason Lee | mason@orbitfoods.example |
| Nova Retail | Retail Technology | Sophia Kim | Active | Scale | $10,800 | Mia Carter | mia@novaretail.example |
| Peak Property Group | Property Management | Noah Williams | Lead | Starter | $2,300 | James Hall | james@peakproperty.example |

- [ ] `S01-009` Store MRR as integer cents and start every account at version 1.

## Exact invoices

Seed exact records from specification Section 6.2, preserving invoice number, account, amount, status, issued date, due date and description:

- [ ] `S01-010` 1041 Acme `$12,500` Paid, issued Jun 1, due Jun 30, annual subscription.
- [ ] `S01-011` 1042 Northstar `$7,800` Pending, issued Jul 1, due Jul 24, July subscription.
- [ ] `S01-012` 1043 Harbor `$15,200` Overdue, issued Jul 1, due Jul 5, July subscription.
- [ ] `S01-013` 1044 Summit `$6,400` Pending, issued Jul 1, due Jul 29, July subscription.
- [ ] `S01-014` 1045 BrightBridge `$1,900` Draft, issued Jul 10, due Aug 2, starter proposal.
- [ ] `S01-015` 1046 Orbit `$5,600` Paid, issued Jul 1, due Jul 10, July subscription.
- [ ] `S01-016` 1047 Nova `$10,800` Pending, issued Jul 1, due Jul 22, July subscription.
- [ ] `S01-017` 1048 Peak `$2,300` Overdue, issued Jun 8, due Jul 8, pilot subscription.
- [ ] `S01-018` 1049 Acme `$4,500` Overdue, issued Jul 1, due Jul 12, implementation work.
- [ ] `S01-019` 1050 Northstar `$3,200` Paid, issued Jun 1, due Jun 28, migration service.
- [ ] `S01-020` 1051 Harbor `$2,750` Pending, issued Jul 1, due Jul 31, training package.
- [ ] `S01-021` 1052 Summit `$1,850` Pending, issued Jul 5, due Aug 4, additional seats.
- [ ] `S01-022` 1053 Orbit `$4,000` Paid, issued Jun 3, due Jul 3, integration support.
- [ ] `S01-023` 1054 Nova `$6,250` Overdue, issued Jun 1, due Jul 1, analytics module.
- [ ] `S01-024` Store amounts as cents and start every invoice at version 1.

## Query modules and GET APIs

- [ ] `S01-025` Account list includes open-invoice aggregates.
- [ ] `S01-026` Invoice list supports validated status, strict minimum amount, account, search and date filters with account join.
- [ ] `S01-027` Dashboard query computes current metrics and recent/attention records from database.
- [ ] `S01-028` July comparison filters `issuedAt` by UTC month boundaries.
- [ ] `S01-029` Due-within-14-days uses fixed demo calendar semantics.
- [ ] `S01-030` Implement GET `/api/accounts`, `/api/accounts/[id]`, `/api/invoices`, `/api/invoices/[id]`, `/api/dashboard`.
- [ ] `S01-031` Validate params/query and return typed envelopes/errors.

## Exact verification assertions

- [ ] `S01-032` 8 accounts, 14 invoices, zero logs, zero pending actions.
- [ ] `S01-033` Active + At Risk MRR `$58,300`; Active 5; At Risk 1.
- [ ] `S01-034` Pending `5 / $29,600`; Overdue `4 / $28,250`.
- [ ] `S01-035` Outstanding `9 / $57,850`; Paid `4 / $25,300`; Draft `1 / $1,900`.
- [ ] `S01-036` All invoices `14 / $85,050`.
- [ ] `S01-037` Overdue above `$5,000` is `2 / $21,450`.
- [ ] `S01-038` Pending due within 14 days is `4 / $27,750`.
- [ ] `S01-039` July Paid `1 / $5,600`; July Overdue `2 / $19,700`; July total `$56,800`; overdue share 34.7% rounded.
- [ ] `S01-040` Target invoices 1047 and 1052 exist at expected status/version.
- [ ] `S01-041` First post-seed generated number is 1055.

## Reset/verify scripts

- [ ] `S01-042` `demo:reset` resets database, applies migrations, seeds exact data, clears logs/pending and prints counts.
- [ ] `S01-043` Reset is repeatable and produces identical business data.
- [ ] `S01-044` `demo:verify` executes every assertion above and exits nonzero on mismatch.
- [ ] `S01-045` Scripts share domain seed/reset helpers with later protected hosted reset where practical.

## Tests and failure states

- Query totals/filters and strict greater-than semantics.
- UTC month/date window behavior.
- Missing entity typed not-found.
- Invalid status/amount/date query typed validation error.
- Relation restrict behavior.
- Repeat reset and empty audit tables.

## Explicit non-goals

- No mutation APIs except reset internals.
- No UI pages beyond prior smoke surface.
- No static UI metric values.

## Exit gate

- [ ] Migration, reset and verify work from a clean checkout.
- [ ] Exact seed and all numeric assertions pass.
- [ ] GET APIs use live database values and typed errors.
- [ ] Lint, typecheck, tests, build and `demo:verify` pass.

## Codex acceptance record

```text
Status: ACCEPTED
Requirements checked: S01-001 through S01-045, exact fixtures and aggregates, query/API validation, clean bootstrap, repeat reset, relation restriction, rollback, numbering, and failure-state coverage.
Defects fixed: Absent SQLite bootstrap; transactional rollback verification; exact relationship/date snapshots; isolated test database; strict unknown/duplicate/unsafe query rejection; route-ID validation; shared date conversion; precise Prisma relation verification; deterministic sprint acceptance harness.
Commands/results: format:check PASS; lint PASS; typecheck PASS; unit/integration tests PASS (193/193); sprint:01:verify PASS against a confirmed-absent database and repeated reset; demo:verify PASS; production build PASS; focused Playwright smoke PASS (1/1).
Residual risks: Prisma package.json seed configuration emits a Prisma 7 deprecation warning but does not affect current runtime correctness.
Reviewer/date: Codex / 2026-07-19
```
