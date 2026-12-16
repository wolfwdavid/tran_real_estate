---
phase: 25-owned-portfolio
plan: 01
subsystem: finance-core
tags: [portfolio, analyze, lease-ends, pure-math]
requires: []
provides: [ownedInputs, ownedFigures, portfolioTotals, leaseEnds, daysBetween, stampEntered, LEASE_WINDOW_DAYS, MAX_OWNED_UNITS, MAX_UNIT_RENT_CENTS]
affects: [packages/core/src/finance/index.ts]
key-files:
  created:
    - packages/core/src/finance/portfolio.ts
    - packages/core/src/finance/portfolio.test.ts
  modified:
    - packages/core/src/finance/index.ts
metrics:
  completed: 2026-12-16
  tasks: 3
---

# Phase 25 Plan 01: Portfolio math Summary

Pure owned-portfolio math in core: an all-cash shell fed to the unchanged `analyze()`, plus cash flow, DSCR, equity, rollups, lease ends and entered-date stamping.

## Commits

- Task 1: feat(25-01) add pure owned-portfolio math over the unchanged analyzer (portfolio.ts, index.ts export)
- Task 2: test(25-01) pin owned-portfolio math with oracle, boundary and property tests
- Task 3: mutation proof only (no file changes; every mutation reverted)

## Verification

- `portfolio.test.ts`: 43 tests pass (acceptance floor 25). finance + crm folders: 19 files, 419 tests pass.
- `scripts/test-lanes.test.ts`: 19 pass, no lane manifest change. `grep -c "performance.now\|Date.now"` on the test is 0.
- `pnpm check`: 0 errors, 0 warnings. `pnpm lint`: 0 errors (1 pre-existing warning in `GenerationPanel.svelte`, not touched).
- `tsc -p packages/core --noEmit` clean. analyze.ts, definitions.ts, expenses.ts unchanged. No `validateDealInputs` or `new Date(` in portfolio.ts.

## Mutation evidence

Each mutation applied to portfolio.ts, named test run, reverted with `git checkout`, and re-run green.

| # | Mutation | Failing tests (examples) |
|---|----------|--------------------------|
| 1a | vacant rent counted in ownedInputs | 4 failed: "vacancy is never modelled > a vacant unit with a huge rent changes no figure"; "appending a vacant unit never changes the figures"; "ownedFigures oracle > matches a live analyze() call..."; "an all-vacant property has rent 0..." |
| 1b | vacancy lines not filtered | 1 failed: "vacancy is never modelled > a vacancy-kind line does not change expenses or NOI" |
| 2a | drop `- payment` in cash flow | 3 failed: "cash flow subtracts the payment"; "a negative cash flow stays negative"; oracle |
| 2b | drop `payment > 0` DSCR guard | 2 failed: "no payment and payment 0 give dscr null..."; "every numeric output is finite or null" |
| 3a | unvalued property counts as value 0 (ownedFigures) | 3 failed: "no value gives null cap rate and null equity"; "totals count coverage and leave the unvalued property out of equity"; "no balances give null debt..." |
| 3b | same, in portfolioTotals (equityCovered/sum) | 3 failed: "totals count coverage and leave the unvalued property out of equity"; "totals equal the sum of per-property figures"; "no balances give null debt..." |
| 7 | stampEntered always re-stamps | 1 failed: "stampEntered > unchanged cents keeps the object and its date" |
| 8a | `daysFromToday >= windowDays` (window `< 90`) | 3 failed: "day 90 is included and day 91 is not"; "lease 90 days from today kept: true"; "a custom window narrows the result" |
| 8b | ended always false | 2 failed: "lease -1 days from today kept: true"; "lease -400 days..." |
| 8c | sort descending | 2 failed: "ended first (most overdue first), then soonest..."; "lease ends are sorted, occupied only and within the window" |

No mutation stayed green, so no test had to be added. After the last revert: `git status` shows only the pre-existing `.planning/config.json` change, and `grep "< windowDays"` is empty.

## Deviations from Plan

None. The plan was followed as written. The repo-level re-stamp mutation is left to plan 25-03 as the plan states.

## Not verified

Playwright, full `pnpm test:unit` and a full build were not run (not required by this plan). INV-10..INV-13 are not marked complete in REQUIREMENTS.md, per instruction.

## Self-Check: PASSED
