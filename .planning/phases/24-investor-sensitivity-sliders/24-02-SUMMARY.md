---
phase: 24-investor-sensitivity-sliders
plan: 02
subsystem: finance-core
tags: [sensitivity, break-even, bisection, analyzer]
requires: [24-01]
provides: [breakEvens, BreakEven, BreakEvens, BreakEvenReason]
affects: [investor analyzer sensitivity panel (plans 03-05)]
tech-stack:
  added: []
  patterns: [integer bisection over unchanged analyze(), adjacent-crossing invariant, reason codes instead of verdicts]
key-files:
  created: []
  modified:
    - packages/core/src/finance/sensitivity.ts
    - packages/core/src/finance/sensitivity.test.ts
decisions:
  - "DSCR readout also reports no-loan-dscr when the loan exists but the rounded payment is 0, because the predicate requires paymentMonthly > 0."
  - "The 'unavailable' reason is only reachable when the whole-dollar re-check fails 6 times in a row; no test constructs it."
metrics:
  tasks: 1
  completed: 2026-12-13
---

# Phase 24 Plan 02: Break-even solvers Summary

`breakEvens(adjustedInputs)` returns rent for zero cash flow, vacancy for zero cash flow, rate for zero cash flow and rent for DSCR 1.0 by integer bisection over the unchanged `analyze()`. Every no-solution case carries a reason code and no verdict wording.

## What was built

- `crossUp` / `crossDown` private bisection helpers keeping an adjacent-crossing invariant.
- Predicates: cash flow non-null and >= 0; DSCR as the integer compare `noiMonthly >= paymentMonthly && paymentMonthly > 0` (never a float).
- Ranges: rent `[0, MAX_CENTS - otherIncomeCents]`, vacancy `[0, 10000]`, rate `[0, 25000]`. Rent is returned in cents rounded up to a whole dollar and re-checked, stepping up a dollar at a time (at most 5) before giving 'unavailable'.
- Gating: blank rate on a mortgage with a loan gives 'needs-rate' for rent, vacancy and DSCR while the rate readout still solves; cash or a $0 loan gives 'no-loan-rate' / 'no-loan-dscr' while rent and vacancy still solve; dollar vacancy and a missing vacancy line give their own codes.

## Verification

- `pnpm exec vitest run packages/core/src/finance --maxWorkers=2`: pass (15 files, 337 tests).
- `pnpm exec eslint` on both files: pass. `pnpm exec tsc -p packages/core --noEmit`: pass.
- Acceptance greps: `noiMonthly >= ` 1, `dscr >= 1` 0, verdict words 0, `export function breakEvens` 1.
- Mutation: changing the DSCR predicate to `noiMonthly >= paymentMonthly + 100` failed 2 tests (the DSCR identity property and the case A test), then reverted.
- 200 `breakEvens` calls on case A finish under the 2 s ceiling.

## Property counterexamples

None. Over 500 runs each, vacancy and rate satisfy `g(x)` and `!g(x + 1)`, and the whole-dollar rent satisfies `g(v)` and `!g(v - 100)` with percent lines capped at 6000 bps. The strict one-dollar-below check held, so no wobble tolerance was needed. The DSCR identity (rent at DSCR 1.0 equals rent at cash flow 0 whenever a payment exists) held.

## Deviations from Plan

- The plan's reason list has 'unavailable' for a null cash flow from another cause. The only cause analyze() has for a null cash flow is a blank rate, handled as 'needs-rate', so 'unavailable' is only returned if the whole-dollar re-check fails 6 times. It has no dedicated test.
- Payment-rounds-to-0 loans get 'no-loan-dscr' (small addition, keeps the predicate's `paymentMonthly > 0` consistent).

## Known Stubs

None.

## Threat Flags

None. Pure function, bounded intervals, no storage or network.

## Self-Check: PASSED

Files exist (sensitivity.ts, sensitivity.test.ts); commit cf3e3cb present.
