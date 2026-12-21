# Phase 28 initial-JS measurement

Tool: `node .planning/phases/28-investor-depth/measure-initial-js.mjs` (copies `initialJs()` from
`scripts/assert-budget.mjs`, prints the counted file list and gz sum, and checks the sum equals
`initialJs()` for the same page). Pass `--grep <substring>...` to fail if any counted file contains it.
Builds: `pnpm build:root` (`apps/web/build`) and `pnpm build:configured` (`apps/web/build-configured`).

## Before (no Phase 28 source changes, 2026-12-21)

| Route | Build | gz bytes | Date |
|-------|-------|----------|------|
| /investor/analyze/ | root | 252903 | 2026-12-21 |
| /investor/analyze/ | configured | 253250 | 2026-12-21 |
| /investor/portfolio/ | root | 240900 | 2026-12-21 |
| /investor/portfolio/ | configured | 241216 | 2026-12-21 |

## After

| Route | Build | gz bytes | Delta vs Before | Plan / date |
|-------|-------|----------|-----------------|-------------|
| /investor/analyze/ | root | | | interim: plan 03; final: plan 06 |
| /investor/analyze/ | configured | | | interim: plan 03; final: plan 06 |
| /investor/portfolio/ | root | | | final: plan 06 (after plan 05) |
| /investor/portfolio/ | configured | | | final: plan 06 (after plan 05) |

## Rules

1. Structural gate: the files `initialJs()` counts for `investor/analyze/index.html` must contain no code
   from `SensitivityGrid.svelte` or `packages/core/src/finance/sensitivity-grid.ts`. The grid lives only
   in a lazily requested chunk.
2. Recorded delta ceiling per route (analyze and portfolio, root and configured builds): 2,048 B gz growth
   over Before (default, owner may change). This reuses `HEADROOM_BYTES = 2048` at
   `scripts/assert-budget.mjs` line 20 (the script's number is 2048, matching).
3. `/investor/analyze/` is not added to `HARD`; `scripts/assert-budget.mjs` is not edited; the 60 KB limit
   and the 2,048 B headroom are not raised.
