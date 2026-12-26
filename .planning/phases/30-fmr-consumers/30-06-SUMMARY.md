---
phase: 30-fmr-consumers
plan: 06
subsystem: studio
tags: [snapshot, hud-fmr, save, e2e, tdd]
requires:
  - phase: 30-fmr-consumers
    provides: buildFmrBlock, record fmr key (30-04); toggle row and report block (30-05)
provides:
  - save-time HUD block built from the whole fmr/safmr files (lazy imports, only when ticked)
  - unavailable block on any load failure, save never blocked
  - e2e proof of default, save, failure and offline print behaviour on root and sub
affects: []
tech-stack:
  added: []
  patterns: [injected loaders keep the pure builder file free of the data layer]
key-files:
  created: []
  modified:
    - apps/web/src/lib/features/studio/snapshot/SnapshotBuilder.svelte
    - apps/web/src/lib/features/studio/snapshot/fmr-block.ts
    - apps/web/src/lib/features/studio/snapshot/snapshot-calls.test.ts
    - apps/web/tests/e2e/snapshot-builder.spec.ts
    - apps/web/tests/e2e/snapshot-print.spec.ts
key-decisions:
  - "The save helper buildFmrForSave lives in fmr-block.ts with injected loaders (no new file, no #lib/data import there); SnapshotBuilder.svelte passes the real loaders via dynamic import"
  - "Sample source never calls loadHudFmr/loadHudSafmr; it uses loadSampleFmr(federalFiscalYear(now))"
requirements-completed: []
duration: 25min
completed: 2026-12-26
---

# Phase 30 Plan 06: Save-time HUD block Summary

A snapshot save now freezes the HUD Fair Market Rent block (whole-file fetches, bare URLs, only when the row is ticked), a load failure freezes an unavailable block instead of blocking the save, and printing makes zero HUD requests.

## Tasks

| Task | Commit | Result |
|------|--------|--------|
| 1. Block built inside save() | 70f43911 | `buildFmrForSave` (injected loaders) plus lazy-import wiring in `save()`; 5 unit tests |
| 2. e2e | facb37a7 | 3 live-save tests, sample assertions, 2 print tests, seven-row default/order/axe |

## Verification

- `vitest run src/lib/features/studio --maxWorkers=2`: 14 files, 227 passed. `boundaries.test.ts` (serial config): 7 passed.
- `pnpm check`: 0 errors, 0 warnings. `pnpm banned`: passed (513 files). eslint and prettier clean on touched files.
- Playwright `snapshot-builder.spec.ts` + `snapshot-print.spec.ts`, `--workers=2`: `root` (after build:root) 15 passed; `sub` (after build:sub) 15 passed. `configured` not run (no tests in these specs).
- e2e proves: row ticked by default between days-on-market and market notes; ticked live save makes exactly one fmr.json and one safmr.json request with empty query, none for history.json; unticked makes 0; both files 500 still saves and prints only the unavailable line with no `$`; reloading the print page and printing seeded records makes 0 hud-fmr requests; sample save makes 0 HUD requests; axe at 1280 and 375 on the builder, and on print for safmr and unavailable.

## Deviations from Plan

**1. [Choice] Helper placement.** The plan said a module-level function inside SnapshotBuilder.svelte. It is `buildFmrForSave` in the existing `fmr-block.ts` instead, with injected loaders, so it is unit-testable in the node project (a .svelte module pulls `$app/*`). No new file; `fmr-block.ts` still imports nothing from `#lib/data`. The builder keeps a small lazy `fmrBlock()` wrapper.

**2. [Carried from 30-05] Caveat wording.** The e2e asserts "not a comparative market analysis or a professional valuation" (the banned-terms gate bans "appraisal"), not the plan's "or an appraisal".

**3. Existing test updated.** The "save gate: no data section" e2e now also unticks HUD Fair Market Rent, since it is a data section.

**4. Sample kind.** A sample ZIP outside the sample fixture would freeze kind not-on-file (honest, still saves) rather than omitting fmr.

## Deferred

None. Core quirk from 30-04 (spanZips-only ZIPs read as not-on-file) unchanged.

## Known Stubs

None.

## Self-Check: PASSED

Commits 70f43911 and facb37a7 exist; modified files present.
