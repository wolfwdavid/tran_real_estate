---
phase: 19-js-budget-accuracy-headroom
plan: 03
subsystem: web-bundle
tags: [budget, error-page, slider, lazy-import]
requires: [19-01]
provides:
  - error page without ButtonLink/icon imports
  - affordability slider imported only once a result exists
affects: [19-04]
key-files:
  modified:
    - apps/web/src/routes/+error.svelte
    - apps/web/src/lib/features/shared/affordability/AffordabilityResult.svelte
requirements-completed: []
duration: 25min
completed: 2026-11-29
---

# Phase 19 Plan 03: Error-node and slider cuts Summary

The root error page now uses a plain anchor (ButtonLink's primary class string, same text and href), and AffordabilityResult imports the bits-ui slider from an `$effect` gated on `result !== null && Slider === null`. Tool pages dropped about 2.1 KB; they are still over 58 KB, so BUDGET-02 is NOT closed here (plan 04).

## Tasks

1. Error page anchor + slider gated on result: 3380681
2. Rebuilt both builds, corrected oracle, E2E/axe, this table (no code change)

## Measured corrected figures (KB gz, 1 KB = 1024 B; headroom = 58.00 minus figure)

Baseline = 19-RESEARCH.md corrected table (root / configured).

| Route | Root before | Root after | Delta | Root headroom | Conf. before | Conf. after | Delta | Conf. headroom |
|-------|------|------|------|------|------|------|------|------|
| index.html (not gated) | 60.16 | 60.23 | +0.07 | -2.23 | 60.33 | 60.40 | +0.07 | -2.40 |
| feedback/ | 57.16 | 56.68 | -0.48 | 1.32 | 57.34 | 56.86 | -0.48 | 1.14 |
| for-agents/ | 57.44 | 57.51 | +0.07 | 0.49 | 57.63 | 57.70 | +0.07 | 0.30 |
| for-investors/ | 57.51 | 57.58 | +0.07 | 0.42 | 57.70 | 57.77 | +0.07 | 0.23 |
| for-renters/ | 57.50 | 57.58 | +0.08 | 0.42 | 57.69 | 57.76 | +0.07 | 0.24 |
| tools/ | 55.27 | 53.14 | -2.13 | 4.86 | 55.44 | 53.31 | -2.13 | 4.69 |
| tools/affordability/ | 62.75 | 60.62 | -2.13 | -2.62 | 62.92 | 60.78 | -2.14 | -2.78 |
| tools/cap-rate/ | 62.69 | 60.56 | -2.13 | -2.56 | 62.85 | 60.72 | -2.13 | -2.72 |
| tools/cash-on-cash/ | 62.85 | 60.72 | -2.13 | -2.72 | 63.01 | 60.88 | -2.13 | -2.88 |
| tools/dscr/ | 62.83 | 60.70 | -2.13 | -2.70 | 62.99 | 60.86 | -2.13 | -2.86 |

Legal pages (reported only): root 51.83 / 52.03 / 53.47 / 50.21 (data-coverage, fair-housing, privacy, terms); configured 51.99 / 52.19 / 53.63 / 50.37.

Tool calculator pages dropped 2.13 KB (required: at least 1.9 KB), but all four are still over 58.00 by 2.56 to 2.88 KB and over the 60 KB hard limit by 0.56 to 0.88 KB. The CLI `assert-budget ... --require-tools` exits 1 on both builds (4 FAIL each). The landing page is 60.23 / 60.40 (REPORT only). Marketing routes for-agents, for-investors, for-renters rose by about 0.07 KB (chunk regrouping from removing the shared ButtonLink chunk; not investigated) and are now 0.23 to 0.49 KB under 58 KB, below the 2 KB headroom target. Plan 04 must cut roughly 2.9 KB more on tool pages and about 0.3 to 2.4 KB on the others.

Affordability slider: removed from the untouched-page transfer (research measured +21.2 KB of slider chunks on browser transfer); not re-measured in a browser here, covered by plan 05's cross-check.

## Verification

- `pnpm check`: 0 errors, 0 warnings (web and extension).
- eslint on the two edited files: clean. Full `pnpm lint` exits 1 only on scratch files under `.tools/p19/` (untracked, plan 01 oracle copy and a stale `pr19` checkout there); pre-existing, out of scope.
- `pnpm test:unit`: 376 files, 7566 tests passed.
- `pnpm build:root` and `pnpm build:configured`: exit 0.
- `playwright test renter-affordability a11y.spec --project=root`: 168 passed (includes axe on the 404 page). Also `tools.spec renter-demo-credible`: 58 passed. No network-abort failures, no reruns needed.
- No file under apps/web/tests edited.

## Deviations

None for the code. `onMount` removed from AffordabilityResult (nothing else used it). Header comment updated. No eslint-disable needed on the error page anchor (lint did not fire the rule since href is `resolve()` inline).

## Self-Check: PASSED
