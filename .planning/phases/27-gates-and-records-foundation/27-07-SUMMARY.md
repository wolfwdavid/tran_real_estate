---
phase: 27-gates-and-records-foundation
plan: 07
subsystem: fmr
tags: [debt-11, review-fixes, fmr]
requires: [27-06]
provides: [Phase 26 review IN-01, IN-02, IN-07 fixed]
affects: [apps/web FMR components, packages/core markets]
key-files:
  created: [apps/web/src/lib/features/shared/data/provenance-base.ts]
  modified:
    - packages/core/src/markets/fmr.ts
    - packages/core/src/markets/fmr.test.ts
    - apps/web/src/lib/features/shared/fmr/FmrView.svelte
    - apps/web/src/lib/features/shared/fmr/FmrBenchmark.svelte
    - apps/web/src/lib/features/shared/fmr/fmr.ssr.test.ts
    - apps/web/src/lib/features/shared/data/ProvenanceChip.svelte
    - apps/web/src/lib/features/investor/analyzer/AnalyzerForm.svelte
requirements-completed: []
completed: 2026-12-19
---

# Phase 27 Plan 07: FMR review code items Summary

IN-01, IN-02 and IN-07 fixed with no copy or markup change; DEBT-11 stays open for 27-08 (IN-05, IN-06, IN-03/04).

## Commits

- 0161a5ac fix(27-07): zipFromAddress ignores a trailing country
- afbfd1f3 refactor(27-07): rename FmrView text heading variant, share provenance base classes

## Per item

- IN-02: `zipFromAddress` strips a trailing `, USA | US | U.S.A. | United States` (case-insensitive, optional dots) before the end-anchored ZIP regex. The anchor already rejected a 5-digit house number; tests now pin that. New cases: USA, United States, US, U.S.A., `12345 Oak Ave, Springfield, IL 62704` -> 62704, and `..., IL, USA` -> null. All prior cases and the pathological-input test pass.
- IN-01: heading variant `'label'` renamed `'text'` in FmrView, FmrBenchmark, the AnalyzerForm caller and the ssr test. `id="fmr-heading"` kept as a literal (single FMR block per page; `$props.id()` would break pinned literals, research A6).
- IN-07: new `shared/data/provenance-base.ts` exports `PROVENANCE_BASE` (byte-identical string); ProvenanceChip and FmrView's `TAG` both use it.

## Verification

- vitest core markets: 4 files / 138 passed. web (shared + analyzer): 35 files / 632 passed. web-browser (fmr + AnalyzerForm.fmr): 2 files / 39 passed. scripts project: passed.
- pnpm check 0 errors; pnpm banned, pnpm ui:guard pass; eslint on touched dirs clean; prettier clean after normalising CRLF to LF. `pnpm lint` reports 1 warning (0 errors) in a file outside this plan, not investigated.
- hud-fmr.spec.ts, project root, workers 2: 13/13 passed.
- Builds root and configured rebuilt; `pnpm budget:assert` passed for both.

## Budget (page code, gz bytes)

No route grew; every route is 1 B smaller than the 27-04 figures. Configured tools/affordability/ 59159 (was 59160), margin to the 59392 line 233 B (was 232). Root tools/affordability/ 58948 (was 58949). Other configured routes: extension 52968, feedback 56814, for-agents 57681, for-investors 57805, for-renters 57789, cap-rate 58591, cash-on-cash 58767, dscr 58734, fair-housing-checker 53520, tools/ 52842, trust 54871.

## Deviations

- The plan's own file list was followed. `.planning/config.json` shows modified pre-existing and was not staged.
- Python edits initially wrote CRLF into LF-indexed files (prettier flagged them); normalised to LF before committing.

## Self-Check: PASSED
