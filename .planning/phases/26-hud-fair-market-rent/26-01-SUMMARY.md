---
phase: 26-hud-fair-market-rent
plan: 01
subsystem: core
tags: [hud, fmr, pure-functions, vitest]
requires: []
provides:
  - "@tran/core markets: bedroomColumn, parseBedrooms, zipFromAddress, fmrSource, fmrPlan, lookupFmr, federalFiscalYear, sampleFmrData, SAMPLE_ZIP3, MAX_FMR_BEDROOMS and the FmrData types"
affects: [26-02, 26-05, 26-06, 26-08, 26-10]
tech-stack:
  added: []
  patterns: ["pure core with injected now; refuse (unknown) on any irregularity, never guess an area"]
key-files:
  created:
    - packages/core/src/markets/fmr.ts
    - packages/core/src/markets/fmr.test.ts
  modified:
    - packages/core/src/markets/index.ts
key-decisions:
  - "lookupFmr also requires a rent array of exactly 5 entries, so a short array can never serve column 0 to 3 from a reshaped file"
  - "zipFromAddress needs no lazy-quantifier regex: a comma check plus an end-anchored /[\\s,](\\d{5})(?:-\\d{4})?$/ is linear"
  - "fmrPlan checks the sample-prefix-in-live-mode refusal before the over-4 branch, so invented prefixes never read as a real over-4 line"
requirements-completed: []
duration: 25min
completed: 2026-12-17
---

# Phase 26 Plan 01: Pure FMR core Summary

**Pure bedroom mapping, address-ZIP extraction, sample/real routing, plan, strict area lookup and fiscal-year twin in `@tran/core` markets, pinned by 87 table tests and 8 observed mutations.**

Requirements DATA-06 and DATA-08 are intentionally NOT marked complete (owner UAT first).

## Task Commits

1. Tasks 1 and 2 (module, export, tests): `8495a8e2` (feat)
2. Task 3 (mutation proof): no source change, evidence below

## Test counts

`fmr.test.ts`: 87 passing. `packages/core/src/markets` plus `scripts/test-lanes.test.ts`: 151 passing. `pnpm check`: 0 errors. `pnpm lint`: 0 errors (one pre-existing warning in `GenerationPanel.svelte`, not touched).

## Mutation evidence

Each mutation applied to `fmr.ts`, run with `pnpm exec vitest run packages/core/src/markets/fmr.test.ts --maxWorkers=2`, then `git checkout -- fmr.ts`; final run 87 passed, diff empty.

| Mutation | Red (examples of failing tests) | Green after revert |
|----------|--------------------------------|--------------------|
| M2 `getUTCMonth() >= 10` | 2 failed: `federalFiscalYear > 2026-10-01 is FY2027`, `2027-10-01 is FY2028` | yes |
| M2 `getUTCMonth() >= 8` | 2 failed: `2026-09-30 is FY2026`, `2027-09-30 is FY2027` | yes |
| M9 flip `sampleMode` branch in `fmrSource` | 10 failed: `fmrSource > routes 70299 (sample mode true) to sample`, `routes 74203 (sample mode false) to none`, `fmrPlan > gives unknown for a sample-prefix ZIP in live mode ...` | yes |
| M9 delete the sample-prefix test (sample ZIP reads 'real') | 10 failed: same tests as above | yes |
| M10 `> MAX_FMR_BEDROOMS` to `> 5` | 2 failed: `bedroomColumn > gives over for 5 and never the 4-bedroom column`, `fmrPlan > gives over for 5 bedrooms ...` | yes |
| M10 map 'over' to column 4 | 5 failed: `bedroomColumn > gives over for 5/6/20 ...`, `fmrPlan > gives over for 5/12 bedrooms ...` | yes |
| M10 treat null as 0 | 3 failed: `bedroomColumn > gives no input for null`, `fmrPlan > gives none for zip 74103 bedrooms null`, `never plans a lookup for null bedrooms` | yes |
| M27 (core) `fmrPlan` returns a lookup for null bedrooms | 4 failed: `fmrPlan > never plans a lookup for null bedrooms`, `gives none for zip 74103 bedrooms null/-1/2.5` | yes |

No mutation stayed green, so no test had to be added after the fact.

## Deviations from Plan

**1. [Rule 1 - Bug in own test] Real-ZIP cases used a sample-prefix ZIP**
- Found during: Task 2 first run (6 failures)
- Issue: the draft tests used 74201 as a "real" ZIP, but 742 is a sample prefix, so the module correctly routed it to sample/unknown.
- Fix: real-ZIP cases in the `fmrSource` and `fmrPlan` groups use 74103. `lookupFmr` cases keep 74201 as a plain key (lookup does not route).
- Commit: `8495a8e2` (before commit)

**2. Small implementation choices beyond the plan text**: `lookupFmr` requires `rent.length === 5` and uses `Object.hasOwn` so keys like `constructor` and `__proto__` read unknown (both tested). `zipFromAddress` uses the linear form described above rather than the RESEARCH sketch regex; the behavior table is identical, and a 60,000-character pathological input is tested.

## Auth gates

None.

## Known Stubs

None.

## Threat Flags

None.

## Self-Check: PASSED

- `packages/core/src/markets/fmr.ts`, `fmr.test.ts` exist; `index.ts` has one `fmr.js` line.
- Commit `8495a8e2` exists; `grep "new Date(\|Date.now" fmr.ts` prints nothing.
