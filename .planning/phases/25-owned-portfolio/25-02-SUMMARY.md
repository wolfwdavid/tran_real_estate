---
phase: 25-owned-portfolio
plan: 02
subsystem: storage
tags: [portfolio, dexie, backup, schema, zod]
requires: [25-01]
provides: [portfolioRecordSchema, portfolioDataSchema, PORTFOLIO_STORES, PORTFOLIO_BACKUP_TABLES, portfolioTable, TranDb.portfolio, Dexie version 8]
affects: [apps/web/src/lib/storage/db.ts, apps/web/src/lib/storage/backup-registry.ts]
key-files:
  created:
    - apps/web/src/lib/features/investor/portfolio/schema.ts
    - apps/web/src/lib/features/investor/portfolio/schema.test.ts
    - apps/web/src/lib/features/investor/portfolio/tables.ts
  modified:
    - apps/web/src/lib/storage/db.ts
    - apps/web/src/lib/storage/backup-registry.ts
    - apps/web/src/lib/storage/db.test.ts
    - apps/web/src/lib/storage/studio/studio-storage.test.ts
    - apps/web/src/lib/storage/backup-registry.test.ts
    - apps/web/src/lib/storage/backup.test.ts
    - apps/web/tests/e2e/support/seed-all.ts
    - apps/web/tests/e2e/backup-roundtrip.spec.ts
metrics:
  completed: 2026-12-16
  tasks: 3
---

# Phase 25 Plan 02: Portfolio storage Summary

Owned-property record schema, Dexie `version(8)` (additive, no upgrade function), a built-in "Owned properties" backup entry, and every pinned version or table test changed in the same plan.

## Commits

- 1920bf03 feat(25-02): add portfolio record schema, table constants and schema tests
- 91643fa2 feat(25-02): add Dexie version 8 portfolio table and backup registry entry
- c5f15475 test(25-02): pin portfolio backup import, export and replace behaviour

## Verification

- `schema.test.ts`: 12 pass (vacancy line, negative and over-limit cents, non-integer cents, unit rent over cap, 0 and 51 units, bad and timestamp `leaseEnd`, bad `enteredOn`, name/notes limits, `deletedAt: null`; accepted: `sourceDealId`, `atPurchase`, tombstone).
- `apps/web/src/lib/storage` plus `data/schema-registry.test.ts`: 17 files, 256 pass before the import tests; storage folder 16 files, 258 pass with them. `backup.test.ts`: 33 pass (6 new in "portfolio table (INV-14)").
- `pnpm check`: 0 errors, 0 warnings. `pnpm lint`: 0 errors, 1 pre-existing warning (`GenerationPanel.svelte`).
- `pnpm build:root` then `backup-roundtrip.spec.ts --project=root --workers=2`: 1 passed (seeded portfolio row exports, wipes, imports, label matches).
- `git diff` of `db.ts` has no removed lines (pure addition); `grep "verno).toBe(7)" apps/web/src` is empty; no other `verno`, `version(7)` or table-count literal pins exist (`platform.test.ts`, `dealsRepo.test.ts`, `renter-storage.test.ts` use relative checks and needed no edit).

## Mutation evidence

| # | Mutation | Failing tests |
|---|----------|---------------|
| 4 | remove `...PORTFOLIO_BACKUP_TABLES` from `DEFAULT_TABLES` | 11 failed. `schema-registry.test.ts > backup coverage > every DB table is backup-registered or in BACKUP_EXCLUDED_TABLES, never both` ("expected [ 'portfolio' ] to deeply equal []"); `backup-registry.test.ts`: "registers prefs as Settings ... by default", "appends new tables in registration order", "replaces the label when a name is registered again", "returns a snapshot that callers cannot mutate", "_resetBackupRegistry restores the default", "every TranDb table is registered XOR excluded" ("portfolio: expected false to be true"); 4 new `backup.test.ts` portfolio tests |
| 5 | `incoming[name] ?? []` throws when the table is absent (diff.ts lines 66 and 107) | the new tests "a file with no `portfolio` key previews as 0 add ... no-op", "a file holding one portfolio row ... round-trips", "replace import of a backup made before the portfolio clears the local portfolio (D-27)" all fail with `Error: missing`; 15 backup.test.ts tests fail in total |

Both mutations reverted with `git checkout`; storage folder re-run green (258) and `git status` shows only the pre-existing `.planning/config.json`.

## Deviations from Plan

- [Rule 3] The plan's test sketch read `preview.merge.tables`; the plan type is `perTable` with a `table` key, so the new tests use `perTable.find((t) => t.table === 'portfolio')`.
- [Rule 1, wording] `studio-storage.test.ts` describe reworded to "TranDb studio tables (added at version 7)" and the version assertion moved to 8.
- Seed row uses two fixed ids (`portfolioId`, `portfolioUnitId`) because a unit id must be a uuid in the schema.
- `schema.ts` imports `MAX_CENTS`, `MAX_OWNED_UNITS`, `MAX_UNIT_RENT_CENTS` from `@tran/core/finance` (all re-exported there); the name field also trims before the non-blank check.

## Not verified

- Full `pnpm test:unit` not run (not required; only storage and schema-registry folders and the one e2e spec).
- No e2e navigation to `investor/portfolio/` (route does not exist; plan 25-10).
- INV-10..INV-14 not marked complete in REQUIREMENTS.md, per instruction.

## Self-Check: PASSED
