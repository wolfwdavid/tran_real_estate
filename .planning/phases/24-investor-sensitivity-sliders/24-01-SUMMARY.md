---
phase: 24-investor-sensitivity-sliders
plan: 01
subsystem: finance-core
tags: [sensitivity, what-if, integer-units, analyzer]
requires: []
provides: [applySensitivity, leverBaselines, leverBounds, leverValueAt, leverIndexOf, clampToBounds, leverAvailability, measure-route-js]
affects: [investor analyzer sensitivity panel (later plans)]
tech-stack:
  added: []
  patterns: [baseline-anchored integer slider grid, same-object centre identity]
key-files:
  created:
    - packages/core/src/finance/sensitivity.ts
    - packages/core/src/finance/sensitivity.test.ts
    - scripts/measure-route-js.mjs
  modified:
    - packages/core/src/finance/index.ts
decisions:
  - "A clipped slider end sits at the hard limit (0, 25.000, 100%, MAX_CENTS) while the index range stays on the baseline grid, so a typed 0% rate stays reachable."
  - "Vacancy lever targets the first kind 'vacancy' line; a pct line with null bps has baseline 0."
metrics:
  tasks: 3
  completed: 2026-12-13
---

# Phase 24 Plan 01: Sensitivity core Summary

Pure what-if core: absolute integer levers (rent cents, rate thousandths, vacancy bps) applied to a copy of the inputs for the unchanged `analyze()`, with baseline-anchored slider grids, clamping and availability reasons.

## Initial JS BEFORE (D-16)

Measured on an unmodified `pnpm build:root` of HEAD (579574a plus the new script only), before any change under `packages/` or `apps/`:

- `/investor/analyze/` initial JS: **230.7 KB gz** (236198 bytes)
- `/investor/analyze/` initial CSS: **11.9 KB gz** (12226 bytes)

Matches the research figure. Slider check: the bits-ui slider chunk (`chunks/CaKZ5p75.js`, wrapped by `chunks/Dm0FL90M.js`) is referenced only by nodes 29 and 45 (affordability pages); the analyze route loads nodes 0, 2, 21, so the slider is absent from its initial closure.

`pnpm build:configured` then `pnpm budget:assert`: green, before any change (12 gated routes within 60 KB per build). The analyze route is not gated; this is a recorded measurement only.

## Mutation D-18 (float rate path)

Mutation 1: `annualRatePct: rateMilli / 1000` changed to `rateMilli * 0.001`. Suite run: 5 failed, 31 passed. Observed failures:

- `rate unit > rate unit matches parseRateInput for every thousandth 0..25000` : `AssertionError: expected 0.009000000000000001 to be 0.009 // Object.is equality`
- `rate unit matches parseRateInput at 9` : same message
- `rate unit matches parseRateInput at 13` : `expected 0.013000000000000001 to be 0.013`
- `rate unit matches parseRateInput at 18` : `expected 0.018000000000000002 to be 0.018`
- `rate unit matches parseRateInput at 59` : `expected 0.059000000000000004 to be 0.059`

Round values (6750, 6875, 7125, 25000) passed under the mutation, confirming a short round-value list would not have caught it.

Mutation 2: early `return inputs` replaced by `return { ...inputs }`. Suite run: 13 failed, 23 passed, including `centre equals the saved result > centre is the identical object (null levers)`, `override equal to baseline is treated as not set`, all nine `nine reference deals` cases, and the generated-deals property, each `AssertionError: expected { priceCents: ..., (6) } to be { ... } // Object.is equality`.

Both reverted. After revert `cmp` against the pre-mutation copy reports identical, `grep -c "rateMilli \* 0.001"` prints 0, and `pnpm exec vitest run packages/core/src/finance --maxWorkers=2` is green (15 files, 320 tests). (The file was untracked at that point, so `git diff` could not be used; `cmp` was used instead.)

## Verification

- `pnpm exec vitest run packages/core/src/finance --maxWorkers=2`: pass (320 tests).
- `pnpm exec eslint` on both new files: pass. `pnpm exec tsc -p packages/core --noEmit`: pass. `prettier --check`: pass.
- Hand-checked case A what-if (rent 220000, rate 8%, vacancy 7%): NOI 136232, payment 117402, cash flow 18830, equal to a hand-built inputs object.

## Deviations from Plan

- Test name format `$id. $title` printed `undefined` for the id (vitest reads `$id.` as a path), so the nine-deal test names use `$id - $title`.
- The SUMMARY was written after the three tasks rather than between Task 1 and Task 2; the BEFORE figure was taken and held before any change under `packages/` or `apps/`.
- `STATE.md` carried an uncommitted change from the orchestrator before this run; it is committed with the plan metadata. `.planning/config.json` left untouched as instructed.

## Known Stubs

None.

## Threat Flags

None. No storage, network or schema surface added.

## Self-Check: PASSED

Files exist (sensitivity.ts, sensitivity.test.ts, measure-route-js.mjs); commits f13a70e, 61ee651, a1a10b6 present.
