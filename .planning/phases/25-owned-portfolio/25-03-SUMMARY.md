---
phase: 25-owned-portfolio
plan: 03
subsystem: investor-portfolio
tags: [portfolio, dexie, repo, fixtures, dates]
requires: [25-01, 25-02]
provides: [createPortfolioRepo, createProperty, updateProperty, getProperty, listProperties, removeProperty, restoreProperty, portfolioLive, ownedDealIds, localToday, formatDayMonthYear, buildSampleProperties]
affects: [apps/web/src/lib/features/investor/portfolio, apps/web/src/lib/storage/repo.test.ts]
key-files:
  created:
    - apps/web/src/lib/features/investor/portfolio/dates.ts
    - apps/web/src/lib/features/investor/portfolio/dates.test.ts
    - apps/web/src/lib/features/investor/portfolio/owned.ts
    - apps/web/src/lib/features/investor/portfolio/owned.test.ts
    - apps/web/src/lib/features/investor/portfolio/portfolioRepo.ts
    - apps/web/src/lib/features/investor/portfolio/portfolioRepo.test.ts
    - apps/web/src/lib/features/investor/portfolio/fixtures/sample-portfolio.ts
    - apps/web/src/lib/features/investor/portfolio/fixtures/sample-portfolio.test.ts
  modified:
    - apps/web/src/lib/storage/repo.test.ts
metrics:
  completed: 2026-12-16
  tasks: 3
---

# Phase 25 Plan 03: Portfolio repo and helpers Summary

Owned-property repo (create, update, get, list, remove, restore, live query) with schema validation on every write, firstRecordAt written in the create transaction, and entered dates stamped through core `stampEntered`; plus local date helpers, the live-rows-only Owned tag set and a synthetic three-property sample fixture.

## Commits

- 3c1eb399 feat(25-03): add local date helpers and live-only Owned tag set
- d91009e2 feat(25-03): add owned-property repo with tombstone, restore and entered-date stamping
- 86850efc refactor(25-03): drop unused destructuring in portfolio repo and its test (lint fix)
- ed7a85bd feat(25-03): add synthetic sample portfolio fixture covering every lease and figure state

## Verification

- `dates.test.ts` + `owned.test.ts`: 9 pass. `portfolioRepo.test.ts` + `storage/repo.test.ts`: 24 pass (3 new reminder tests). `sample-portfolio.test.ts`: 9 pass. All six files together: 54 pass.
- `pnpm guard`: passed (2400 files). `pnpm check`: 0 errors, 0 warnings (web and extension). `pnpm lint`: 0 errors, 1 pre-existing warning (`GenerationPanel.svelte`).
- `grep "Intl|date-fns|features/agent" dates.ts`: empty. `grep firstRecordAt portfolioRepo.ts`: 3 lines. `grep stampEntered portfolioRepo.ts`: 5 lines.

## Mutation evidence

| # | Mutation | Failing tests |
|---|----------|---------------|
| 10 | owned.ts includes tombstoned rows (drops the `deletedAt === undefined` check) | 2 failed: "ownedDealIds > ignores tombstoned rows" (expected [ ...(2) ] to deeply equal [ Array(1) ]); "ownedDealIds > remove clears the tag and Undo restores it" (expected true to be false) |
| 6 | delete the `META.firstRecordAt` write in createProperty | 3 failed: portfolioRepo "writes firstRecordAt once; a second create does not overwrite it" (expected undefined to be '2026-12-10T12:00:00.000Z'); repo.test "a portfolio row alone counts as a record and stamps firstRecordAt" (expected undefined to be '2026-10-01T12:00:00.000Z'); repo.test "the reminder is due after 7 days with only a portfolio row" (expected { due: false } to deeply equal { due: true, days: 7, never: true }) |
| 7 (repo) | updateProperty builds a fresh `{cents, enteredOn: today}` for the value estimate instead of calling stampEntered | 1 failed: "updateProperty > unchanged value estimate keeps its enteredOn; changed gets today; cleared becomes null" (expected { cents: 25000000, ... } to deeply equal ...) |

Mutation 6 and 7 reverted with `git checkout` (portfolioRepo.ts was committed first); 24 tests re-run green. Mutation 10 was applied to an uncommitted new file, so it was reverted by hand-restoring the line; 9 tests re-run green and the file was committed after.

## Deviations from Plan

- [Rule 3] Fixture test could not import `EMAIL`, `PHONE` and `SAMPLE_ZIP3` from `scripts/lib/real-data-rules.mjs`: svelte-check rejects the untyped `.mjs` (10 implicit-any errors). The test mirrors the three constants locally; `pnpm guard` remains the enforcer and passes.
- [Rule 3] Fixture test imports `SAMPLE_METROS` from `#lib/data/index.ts` (the gateway port), not `fixtures/sample-metros.ts`, because ESLint restricts the internal path.
- [Rule 1, lint] Unused destructuring (`_deletedAt`, `_s`, `_a`, `_id`) replaced by a delete on a copy and plain spreads; separate commit 86850efc.
- Acceptance grep `grep "portfolioRepo\|@example\|@" sample-portfolio.ts` prints two `@tran/core` import lines (the `@` matches package scopes). No `portfolioRepo`, `@example` or email exists; the fixture test asserts no email or phone in the data and no repo or storage import.
- Sample unit ids are fixed uuids (schema requires uuid units); property ids are `sample-1..3` as planned.
- `restoreProperty` takes only the prior row (no `now` parameter); the repo clock supplies updatedAt.

## Not verified

- Full `pnpm test:unit`, Playwright and a build were not run (not required). INV-10..INV-14 not marked complete in REQUIREMENTS.md, per instruction.
- Sample fixture is not yet rendered anywhere (plans 25-05 and later).

## Self-Check: PASSED
