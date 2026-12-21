---
phase: 28-investor-depth
plan: 01
subsystem: finance-core
tags: [sensitivity, grid, budget, INV-15]
requires: []
provides:
  - "sensitivityGrid(inputs) pure 9x9 rate-by-rent grid in @tran/core/finance"
  - "28-BUDGET-MEASURE.md Before figures and measure-initial-js.mjs"
affects: [28-03, 28-05, 28-06]
tech-stack:
  added: []
  patterns: ["every cell = analyze(applySensitivity(...)); no new formula"]
key-files:
  created:
    - packages/core/src/finance/sensitivity-grid.ts
    - packages/core/src/finance/sensitivity-grid.test.ts
    - .planning/phases/28-investor-depth/28-BUDGET-MEASURE.md
    - .planning/phases/28-investor-depth/measure-initial-js.mjs
  modified:
    - packages/core/src/finance/index.ts
key-decisions:
  - "Step sizes are module constants (rate lever index 2k = 500 milli, rent index 5j = 5%, k,j in -4..4), not parameters"
  - "Dropped counts are derived from the kept steps (4 minus kept per side), so the result reports rateLow/rateHigh/rentLow/rentHigh"
requirements-completed: [INV-15]
duration: 10 min
completed: 2026-12-21
---

# Phase 28 Plan 01: Rate-by-rent grid core and before measurement Summary

Pure `sensitivityGrid(inputs)` (9x9, saved deal at step 0 on both axes, out-of-bounds steps dropped and counted) built only from `analyze` and `applySensitivity`, plus recorded before figures for initial JS on the analyze and portfolio routes.

## Tasks

| Task | Commit | Notes |
|------|--------|-------|
| 1 Before measurement | 50788ed0 | 28-BUDGET-MEASURE.md, measure-initial-js.mjs |
| 2 RED tests | 283962be | module missing, suite fails to import |
| 2 GREEN grid + export | 581c2508 | 8 tests pass |

## Before figures (gz bytes, initialJs)

| Route | root | configured |
|-------|------|------------|
| /investor/analyze/ | 252903 | 253250 |
| /investor/portfolio/ | 240900 | 241216 |

The script's sum equals `initialJs()` for all four (no MISMATCH printed). `scripts/assert-budget.mjs` untouched (`git diff --stat` empty). The 2,048 B ceiling is recorded as default, owner may change; `HEADROOM_BYTES = 2048` confirmed at line 20.

## Verification observed

- `pnpm exec vitest run --project core packages/core/src/finance/sensitivity-grid.test.ts`: 8 passed.
- `pnpm exec vitest run --project core`: 91 files, 2673 tests passed.
- `pnpm check`: 0 errors (extension and web); eslint on the two new files: clean.
- Forbidden-formula grep (`annualRatePct [/*]`, `paymentCents`, `Math.pow`) on sensitivity-grid.ts: no match.

## Mutation proof (planted, observed, reverted)

Planted: each cell rebuilt as `analyze({ ...inputs, rentCents, financing: { ...financing, annualRatePct: rateMilli / 1000 } })`, bypassing `applySensitivity`. Result: Test 2 (decimals, rate 6.3333) went red:

```
× decimals: a rate with more than three decimals keeps the centre exact
AssertionError: expected { version: 1, …(24) } to deeply equal { version: 1, …(24) }
Tests  1 failed | 7 passed (8)
```

Reverted from backup; suite green again (8 passed). The planted change was never committed.

## Deviations from Plan

- [Style] The RED test commit was made before the implementation, as TDD requires; the test file was later reformatted with prettier in the GREEN commit. No behavior change.
- The plan's Test 5 "-0.4 dollars" case is pinned as a centre cash flow between -1 and -40 cents (found by scanning rent near the break-even); flag assertion is on the integer value, text rounding belongs to the UI.

None otherwise. No stubs, no new threat surface.

## Self-Check: PASSED

Files exist (grid, test, measure md, script), commits 50788ed0, 283962be, 581c2508 present.
