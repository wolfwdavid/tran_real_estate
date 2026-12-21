---
phase: 28-investor-depth
plan: 03
subsystem: investor-analyzer-ui
tags: [sensitivity, grid, lazy-chunk, e2e, budget, INV-15, INV-16]
requires: ["28-01", "28-02"]
provides:
  - "Rate and rent grid mounted on the analyzer as a collapsed, gated, lazy disclosure"
  - "sensitivity-grid.spec.ts: 15 e2e tests (baseline equality, laziness, no writes, layout, axe)"
  - "Interim analyze budget figures and the structural lazy-chunk check"
affects: [28-06]
tech-stack:
  added: []
  patterns: ["gate derived from page state, chunk loaded from an $effect once open and gate passes", "grid-gate-copy.ts split so shared chunks carry only the page's strings", "type-only barrel re-export to keep lazy core code out of the eager chunk"]
key-files:
  created:
    - apps/web/tests/e2e/investor/sensitivity-grid.spec.ts
    - apps/web/src/lib/features/investor/analyzer/grid-gate-copy.ts
  modified:
    - apps/web/src/lib/features/investor/analyzer/AnalyzerPage.svelte
    - apps/web/src/lib/features/investor/analyzer/SensitivityGrid.svelte
    - apps/web/src/lib/features/investor/analyzer/grid-copy.ts
    - packages/core/src/finance/index.ts
    - .planning/phases/28-investor-depth/28-BUDGET-MEASURE.md
key-decisions:
  - "Gate order not-saved, unsaved, unavailable; inputs come only from s.parsed.inputs. Apply on the what-if panel edits the form, so the grid steps aside as 'unsaved' until Save (the grid never shows slider figures)"
  - "The page imports its four strings from grid-gate-copy.ts, not grid-copy.ts, so the shared chunk does not carry grid copy"
  - "finance barrel re-exports sensitivity-grid.ts type-only; the component imports sensitivityGrid from @tran/core/finance/sensitivity-grid"
requirements-completed: [INV-15, INV-16]
duration: 70 min
completed: 2026-12-21
---

# Phase 28 Plan 03: Mount the grid and prove it Summary

Rate and rent grid is on the analyzer as a collapsed disclosure (not-saved, unsaved and unavailable gates, one lazy import), backed by a 15-test e2e spec; the grid, its copy and its core code are provably absent from the eager closure and the analyze delta is +1115 B gz (root) and +1128 B gz (configured).

## Tasks

| Task | Commit | Notes |
|------|--------|-------|
| 1 mount disclosure in AnalyzerPage | 868a0eb7 | check and lint clean |
| 2 e2e spec (+ scroll-region fix) | 70a3f067 | 15 tests green on root |
| 3 structural check, interim measurement | 4fbf311b (eager-chunk fix), 35ac25b6 (measure doc) | budget:assert exits 0 |

## Measured (Before from 28-BUDGET-MEASURE.md)

| Route | Build | Before | After (interim) | Delta | Ceiling 2,048 |
|-------|-------|--------|-----------------|-------|---------------|
| /investor/analyze/ | root | 252903 | 254018 | +1115 | under |
| /investor/analyze/ | configured | 253250 | 254378 | +1128 | under |
| /investor/portfolio/ (info only) | root | 240900 | 240900 | 0 | n/a |
| /investor/portfolio/ (info only) | configured | 241216 | 241216 | 0 | n/a |

First measurement was OVER the ceiling (root +2054, configured +2078) and the structural check failed. Cause and fix (both in my own new code, no unrelated trimming):
1. The page imported four strings from `grid-copy.ts`; a module shared by the page and the lazy grid lands whole in the shared chunk, so all grid copy shipped eagerly. Fix: `grid-gate-copy.ts` holds only the page's strings; `grid-copy.ts` re-exports them.
2. `export * from './sensitivity-grid.js'` in the finance barrel pulled `sensitivityGrid()` into the eager finance chunk (it also added 289 B to portfolio). Fix: type-only barrel re-export plus a direct module import in the component. Portfolio is back to its Before figure.

Structural check (details and counted-file lists in 28-BUDGET-MEASURE.md): `measure-initial-js.mjs --grep` over every counted file, both builds, found none of `data-grid-saved-cell`, `data-grid-metric-unavailable`, three grid-copy sentences, `cashFlowBelowZero`, `dscrBelowOne`, `rateLow`, `rentHigh`. Positive control: all found in lazy chunks `8Fjl_BzH.js` (root) and `NJExsXnr.js` (configured), neither in the counted list. Result: grid code in eager closure: none. `pnpm budget:assert` exit 0; `scripts/assert-budget.mjs` untouched.

## Tests observed

- `playwright test --project=root --workers=2 sensitivity-grid.spec.ts`: 15 passed (after final build). With `sensitivity.spec.ts`: 29 passed.
- Component browser test `SensitivityGrid.browser.test.ts`: 12 passed. `vitest run --project web apps/web/src/lib/features/investor`: 578 passed. core finance: 335 passed.
- `pnpm check` 0 errors; `pnpm lint` 0 errors (1 pre-existing warning in GenerationPanel.svelte); `pnpm banned` passed; prettier clean.
- Plan 02's untested items now covered in e2e: pinned rate column (computed `position: sticky`), saved-cell outline (computed outline), 320/375/1280 no sideways scroll, rate header visible after scrolling fully right at 375 and 320, axe at 1280 and 375, initial centring of the saved column at 375 (within 24 px of centre).

## Mutation proof

Planted `<GridComponent inputs={sens.adjusted ?? gridGate.inputs} />`, rebuilt, ran the slider test. Red:
`Expected: "$184"  Received: "$245"` (test "what-if sliders do not change the grid"). Reverted (0 `sens.adjusted` left in the file), rebuilt, 15/15 green.

## Deviations from Plan

- **[Rule 1 - Bug] Scroll region widened the page** (plan 02 component). At 375/320 the document scrolled 610/665 px sideways: the `sr-only` (absolute) spans inside the table were laid out against the initial containing block because the region was not positioned. Added `relative` to the region; re-ran green. Also added `grid-cols-[minmax(0,1fr)]` on the section body so the grid item can shrink.
- **[Rule 3 - budget/structure] Eager-chunk leaks** described above (grid-gate-copy.ts, type-only barrel line in `packages/core/src/finance/index.ts`, direct subpath import). `packages/core` and `grid-copy.ts` are outside the plan's `files_modified`; the changes are minimal and required to pass the plan's own structural criterion.
- **Acceptance wording:** `grep -c data-grid-gate AnalyzerPage.svelte` is 1, not at least 3: the three kinds are one dynamic attribute (`data-grid-gate={gridGate.kind}`); e2e asserts all three values. The `sens.` count outside the section is unchanged (0 before and after; the section has none).
- **Slider "apply" semantics:** the plan says applying sliders changes nothing in the grid. Apply edits the form, which makes the deal unsaved, so the grid shows the unsaved gate until Save, then shows the new saved deal. Moving sliders leaves the grid byte-identical (tested). Apply is covered as "grid gated, then correct after save".
- Tests use `?sample=1` for each fresh scenario because a saved draft is restored on reload and hides "Try a sample deal".
- `leverAvailability` was already in the page's eager graph via SensitivityState, so the unavailable gate is computed in the page (no lazy-chunk fallback).

## Not verified

- The cash-on-cash "not available" state (rate 0 down, 0 closing) is exercised in the axe test; I did not separately confirm its reason text beyond `not available`.
- Only the root Playwright project was run (plan command); the sub and configured projects were not run for this spec.
- The sensitivity.spec "collapsed row pinned" layout was green but the grid's own interaction with the sticky results column at 1024+ wide was not separately tested.
- Duplicate landmark name ("Rate and rent grid" on both the section and the scroll region) passed axe; screen reader behaviour not tested by hand.
- Mutation proof ran before the chunk refactor; the final tree was re-run green but the mutation was not repeated after it.

## Known Stubs

None.

## Threat Flags

None. T-28-07 mitigated (slider mutation red, then green), T-28-08 mitigated (no RentCast/AI requests, no IndexedDB writes asserted), T-28-09 mitigated (lazy-chunk structural check plus request count test).

## Self-Check: PASSED

Files exist (sensitivity-grid.spec.ts, grid-gate-copy.ts, 28-BUDGET-MEASURE.md interim section); commits 868a0eb7, 70a3f067, 4fbf311b, 35ac25b6 present.
