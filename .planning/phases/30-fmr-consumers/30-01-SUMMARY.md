---
phase: 30-fmr-consumers
plan: 01
subsystem: ui
tags: [svelte, hud-fmr, small-area-fmr, vitest]
requires:
  - phase: 29-fmr-data-v2
    provides: lookupSmallArea, needsSafmr, loadHudSafmr
provides:
  - smallAreaView pure mapper (reused by the snapshot builder in plan 04)
  - Small Area line, fallback note, load-failure state with Try again in the shared FmrBenchmark/FmrView
  - bundle baseline for the Phase 30 routes
affects: [30-02, 30-03, 30-04]
tech-stack:
  added: []
  patterns: [pure view-state mapper over held data, loader null maps to a failed state before core lookup]
key-files:
  created:
    - .planning/phases/30-fmr-consumers/30-BUDGET-BASELINE.md
    - apps/web/src/lib/features/shared/fmr/smallArea.ts
    - apps/web/src/lib/features/shared/fmr/smallArea.test.ts
  modified:
    - apps/web/src/lib/features/shared/fmr/copy.ts
    - apps/web/src/lib/features/shared/fmr/copy.test.ts
    - apps/web/src/lib/features/shared/fmr/FmrBenchmark.svelte
    - apps/web/src/lib/features/shared/fmr/FmrView.svelte
    - apps/web/src/lib/features/shared/fmr/FmrBenchmark.browser.test.ts
    - apps/web/src/lib/features/shared/fmr/fmr.ssr.test.ts
key-decisions:
  - "safmr.json is fetched only for plan.source 'real' with needsSafmr true; spans and unknown ZIPs also fetch it (RESEARCH: a ZIP only in safmr.json can have a figure), so they show the Small Area loading line briefly before settling"
  - "The fallback note is not announced; the announcer speaks the main line only, so old announcement behaviour is unchanged"
  - "The small-loading state shows the HUD tag (it carries a HUD metro figure)"
requirements-completed: []
duration: 55min
completed: 2026-12-26
---

# Phase 30 Plan 01: Small Area line in the shared FMR block Summary

The shared FmrBenchmark/FmrView now shows the HUD Small Area figure as the main line with the metro figure on a smaller second line, the one fallback note, the existing spans and not-on-file lines, and a retryable load failure that never shows a figure or "not on file".

## Tasks

| Task | Commit | Result |
|------|--------|--------|
| 1 Baseline | 2b13a829 | initialJs gz at 1f997561: investor/analyze 254734, renter/listing 308571, agent/studio/snapshot 214903, print/snapshot 241117, trust 54616 |
| 2 Copy and mapper | f1737eb6 | `smallAreaView` with six kinds, six new strings pinned |
| 3 Wire and render | 37779542 | `loadSafmr` prop, safmr effect, new view states, Try again with focus handling |

## Verification (real output)

- `vitest run src/lib/features/shared/fmr --maxWorkers=2` (node project): 3 files, 149 tests passed.
- `vitest run -c vitest.browser.config.ts src/lib/features/shared/fmr --maxWorkers=2` (real Chromium, incl. axe): 1 file, 36 tests passed.
- `pnpm banned`: passed (509 files). `pnpm check`: 0 errors, 0 warnings (web and extension). `eslint` on shared/fmr: clean. Prettier clean.
- Not run (per plan): Playwright, `pnpm verify`, `pnpm budget:assert` (post-change bundle size is not measured in this plan).

## Deviations from Plan

**1. [Rule 1 - Test update] Existing browser tests adjusted for the new loading step.** A ZIP absent from fmr.json (spans, unknown) now needs safmr.json, so those states appear after a short `small-loading` step instead of synchronously. The stub fmr got `noSmall: [0]` (existing ZIP keeps its metro figure with no request) plus a second area and a stub safmr; the spans/unknown test now waits with `settle`. Files: FmrBenchmark.browser.test.ts.

**2. [Rule 3] SSR attribute order.** `tabindex="-1"` is placed after `class` on `[data-fmr-line]` so the existing SSR regexes still match.

No other deviations. No core, loader or caller files were edited.

## Known observations (not fixed, out of scope)

- If a ZIP is in fmr.json `spanZips` but absent from safmr.json `multi`, core `lookupSmallArea` returns not-on-file, so the block shows the unknown line rather than the spans line. This is Phase 29 core behaviour; the real data should list such ZIPs in `multi`, but it was not verified here.
- A failed fmr.json load still shows `unknown` (unchanged, RESEARCH note).
- The small-loading state shows the HUD tag, which the plan did not specify either way.

## Self-Check: PASSED

Files exist (smallArea.ts, smallArea.test.ts, baseline) and commits 2b13a829, f1737eb6, 37779542 are in `git log`.
