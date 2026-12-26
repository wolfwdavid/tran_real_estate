---
phase: 30-fmr-consumers
plan: 02
subsystem: ui
tags: [svelte, hud-fmr, history, lazy-loading, vitest]
requires:
  - phase: 30-fmr-consumers
    provides: smallAreaView mapper, Small Area line in FmrBenchmark/FmrView (30-01)
  - phase: 29-fmr-data-v2
    provides: historyRows, loadHudHistory
provides:
  - FmrHistory.svelte lazy past-years table (loading, failed, empty, table states)
  - Show past years control in the shared FMR block
affects: [30-03, 30-04]
tech-stack:
  added: []
  patterns: [dynamic-import of a panel on first press, strings split into a lazy-only copy file]
key-files:
  created:
    - apps/web/src/lib/features/shared/fmr/FmrHistory.svelte
    - apps/web/src/lib/features/shared/fmr/FmrHistory.browser.test.ts
    - apps/web/src/lib/features/shared/fmr/history-copy.ts
    - apps/web/src/lib/features/shared/fmr/history-copy.test.ts
  modified:
    - apps/web/src/lib/features/shared/fmr/copy.ts
    - apps/web/src/lib/features/shared/fmr/copy.test.ts
    - apps/web/src/lib/features/shared/fmr/FmrBenchmark.svelte
    - apps/web/src/lib/features/shared/fmr/FmrView.svelte
    - apps/web/src/lib/features/shared/fmr/FmrBenchmark.browser.test.ts
key-decisions:
  - "FmrHistory stays mounted (hidden) after the first open, so Hide then Show never refetches; the loader is called from FmrHistory on mount, never before the first press"
  - "The control carries an inline min-height 2.75rem: component tests load no Tailwind CSS and axe target-size fails on a 21px button beside the note summary"
  - "history-copy.ts holds every history string except Show/Hide (copy.ts); only FmrHistory.svelte imports it and FmrHistory is reached only by dynamic import"
requirements-completed: []
duration: 25min
completed: 2026-12-26
---

# Phase 30 Plan 02: Past-years history table Summary

The shared FMR block now has a "Show past years" control that, on the first press only, lazy-loads a five-fiscal-year table (studio to 4 bedrooms) for the HUD area, with gap years shown as "Not comparable" and no trend wording.

## Tasks

| Task | Commit | Result |
|------|--------|--------|
| 1 History copy and lazy FmrHistory table | 367bd593 | history-copy.ts, FmrHistory.svelte with four panel states, FMR_HISTORY_SHOW/HIDE in copy.ts |
| 2 Control with first-open lazy fetch | 112c8085 | FmrBenchmark owns open state + `import('./FmrHistory.svelte')`; FmrView renders button and panel snippet |

## Verification (real output)

- Node: `vitest run src/lib/features/shared/fmr --maxWorkers=2`: 4 files, 170 tests passed.
- Browser (real Chromium incl. axe): `vitest run -c vitest.browser.config.ts src/lib/features/shared/fmr --maxWorkers=2`: 2 files, 56 tests passed (8 FmrHistory, 48 FmrBenchmark of which 12 new).
- `pnpm banned`: passed (511 files). `pnpm check`: 0 errors, 0 warnings (web and extension). `pnpm ui:guard`: passed. eslint and prettier on shared/fmr: clean.
- Acceptance greps: exactly one `import('./FmrHistory.svelte')`; no static importer of FmrHistory.svelte or history-copy.ts.
- Not run (per plan): Playwright, `pnpm verify`, bundle budget (plan 03/04 measure).

## Deviations from Plan

**1. [Rule 3 - Blocking] Inline min-height on the history button.** Component tests load no Tailwind, so the button measured 21px and axe `target-size` failed on four existing axe tests once the control appeared next to the note summary. Added `style="min-height: 2.75rem"` (same value as `min-h-11`). File: FmrView.svelte.

**2. [Rule 1] Lint/type fixes.** `Component<any>` replaced by an explicit props type; the reset effect uses a key comparison rather than bare expressions; the history area branches return from within each narrowed case.

**3. Process note.** I ran a blanket `git checkout -- .` while diagnosing the axe failure, which discarded my uncommitted Task 2 edits. I re-applied them from the same scripts and re-ran every check; nothing committed was affected. No other repo state was touched.

## Known observations (not fixed)

- The control is hidden for a `safmr` line whose metro is null (no area code), as the plan states; covered by a test.
- Opening the panel on a ZIP then changing bedrooms keeps it open and re-marks the selected column (no area change).

## Self-Check: PASSED

Files exist and commits 367bd593 and 112c8085 are in `git log`.
