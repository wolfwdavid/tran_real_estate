---
phase: 27-gates-and-records-foundation
plan: 04
subsystem: budget-gate
tags: [budget, headroom, tracker, oracle]
requirements: [DEBT-10]
key-files:
  modified:
    - scripts/assert-budget.mjs
    - scripts/assert-budget.d.mts
    - scripts/assert-budget.test.ts
    - apps/web/tests/e2e/helpers/js-transfer.ts
    - docs/RUNBOOK.md
decisions:
  - "D-06 (owner, 2026-12-19): the 2,048 B headroom applies to page code only; page code plus the tracker chunk must be at or under 60 KB"
metrics:
  completed: 2026-12-19
---

# Phase 27 Plan 04: Tracker/headroom rule per owner decision D-06

Page code (tracker excluded) must be under the 58 KB headroom line, and page code plus the tracker chunk must be at or under 60 KB; both rules live in one exported function used by the Node gate and the browser specs. DEBT-10 is complete: `pnpm budget:assert` exits 0 on both builds and both budget-transfer e2e runs are green.

## The rule as implemented (`routeLimitErrors` in scripts/assert-budget.mjs)

- (a) `jsGz > BUDGET_BYTES - HEADROOM_BYTES` (59392 B) fails with
  `<route>: page code <n> B gz is over the 59392 B headroom line (60 KB limit minus 2048 B), over by <n> B`
- (b) `jsGz + trackerGz > BUDGET_BYTES` (61440 B) fails with
  `<route>: page code <n> B + tracker <t> B gz is over the 60 KB limit with the tracker, over by <n> B`
- (c) `TRACKER_MAX_GZ` (1024 B) stays its own error: `tracker chunk is <n> B gz, over TRACKER_MAX_GZ (1024)`.
- A page over 60 KB on its own keeps the single existing "initial JS ... exceeds the 60 KB budget" error (not duplicated as (a)/(b)).
- `BUDGET_BYTES`, `HEADROOM_BYTES`, `TRACKER_MAX_GZ`, the gated route list, `CROSS_CHECK_EXEMPT` and tolerance 0 are unchanged.
- `js-transfer.ts` calls `routeLimitErrors(route, oracle, bytes - measured)` and expects `[]`; no literal 2048 or 61440 in the helper or specs.

## Planted tests (scripts/assert-budget.test.ts, 41 tests green)

- Rule (a): fixture with page code 1 B over the line, no tracker, fails with the headroom message only.
- Re-pointed 27-02 plant: page code exactly on the line plus a 700 B tracker now PASSES (tracker no longer counts toward the line).
- Rule (b) integrated: page code on the line plus a 3000 B tracker fails with the with-tracker message, and the tracker-cap error is also reported (both asserted).
- Rule (b) by figures: direct `routeLimitErrors` calls prove (b) trips at exactly 1 B over the limit, is silent at the boundary, and both rules can be reported together.
- Existing tracker-oversize plant kept.
- Mutation check: disabling (b) fails 2 tests, disabling (a) fails 2 tests.

What this does and does not prove: with a tracker within the 1024 B cap and a 2048 B headroom, (b) cannot trip while (a) holds, so on real builds (b) is a backstop. The integrated test proves (b) is evaluated independently only by using an over-cap tracker (which also raises the cap error); the by-figures test proves the comparison itself. It does not prove (b) trips on a build that satisfies the tracker cap.

## Measured, configured build (gz bytes; line 59392, limit 61440, tracker 859)

| Route | Page code | Tracker | Total | Margin to line | Margin to 60 KB |
| ----- | --------- | ------- | ----- | -------------- | --------------- |
| extension/ | 52969 | 859 | 53828 | 6423 | 7612 |
| feedback/ | 56815 | 859 | 57674 | 2577 | 3766 |
| for-agents/ | 57682 | 859 | 58541 | 1710 | 2899 |
| for-investors/ | 57806 | 859 | 58665 | 1586 | 2775 |
| for-renters/ | 57790 | 859 | 58649 | 1602 | 2791 |
| tools/affordability/ | 59160 | 859 | 60019 | 232 | 1421 |
| tools/cap-rate/ | 58592 | 859 | 59451 | 800 | 1989 |
| tools/cash-on-cash/ | 58768 | 859 | 59627 | 624 | 1813 |
| tools/dscr/ | 58735 | 859 | 59594 | 657 | 1846 |
| tools/fair-housing-checker/ | 53521 | 859 | 54380 | 5871 | 7060 |
| tools/index.html | 52843 | 859 | 53702 | 6549 | 7738 |
| trust/ | 54872 | 859 | 55731 | 4520 | 5709 |

Root build (no tracker): tightest route tools/affordability/ at 58949 B, 443 B to the line.

## Gates run

- `pnpm build:root`, `build:sub`, `build:configured`: exit 0.
- `pnpm budget:assert`: exit 0 on both builds (12 gated routes each).
- Playwright `--project=root --workers=2 budget-transfer`: 13 passed, diff 0 on all 11 cross-checked routes.
- Playwright `--project=configured --workers=2 budget-transfer`: 13 passed, diff 0 on all 11 routes. No sub run.
- `scripts` vitest project: 54 files, 1725 tests passed; `scripts/public-pages.test.ts`: 30 passed.
- `pnpm check`: 0 errors. `pnpm lint`: exit 0 (one pre-existing eslint warning in GenerationPanel.svelte, unrelated).

## History (earlier in this plan)

- Task 1 (bedcd8e2): measured the overage; no small trim existed. Attempts: adding ToolPage/CalculatorShell/NumberField/shared content to the `shell` chunk group made things worse and was reverted; tracker dead-code trim estimated under 100 B and touches consent code.
- Preload-helper spike (3d0e88a7): rejected, no source change. Vite 8.4 wraps every dynamic import in `__vitePreload` and has no switch to disable it; Kit's entry/app.js needs it on every page.
- Owner decision D-06 recorded in 27-CONTEXT.md (47c4568f).

## Commits

- bedcd8e2, 3d0e88a7, 47c4568f (records)
- 7632de42 feat(27-04): headroom applies to page code, 60 KB limit applies with the tracker

## Deviations from Plan

The plan's original options (`trim-larger` / `defer-trim`) were superseded by owner decision D-06 on 2026-12-19. The plan's acceptance check "no limit constant changed" still holds: the constants are unchanged; what changed is which figure the headroom applies to (page code only, instead of page code plus tracker), with the tracker now counted against the 60 KB limit instead.

No other deviations.

## Self-Check: PASSED
