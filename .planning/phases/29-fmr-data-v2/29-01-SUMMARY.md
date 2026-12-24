---
phase: 29-fmr-data-v2
plan: 01
subsystem: data
tags: [hud-fmr, xlsx, gzip-limits, history, safmr]
requires: []
provides:
  - fmr.json v2, safmr.json v1 and history.json v1 formats (build, render, decode, check)
  - parseSafmrWorkbook and parsePriorYearWorkbook
  - buildHistory, rollHistory, fipsByCode, safmrAreaCodes
  - DATA_LIMITS, TOTAL_LIMIT, gzLen, checkDataDir (pure gate)
affects: [29-02, 29-03, 29-04, 29-05]
tech-stack:
  added: []
  patterns: [pure rules module with injected clock, planted-failure red-then-green tests]
key-files:
  created: []
  modified:
    - scripts/lib/xlsx-mini.mjs
    - scripts/lib/xlsx-mini.test.ts
    - scripts/lib/hud-fmr-rules.mjs
    - scripts/lib/hud-fmr-rules.test.ts
key-decisions:
  - "buildFmrObject requires a smallCodes Set (area codes with Small Area rows) so noSmall is never silently empty"
  - "noSmall is an absolute ascending index list; zips, spanZips, safmr zips and multi are delta lists"
  - "buildHistory takes a fourth argument currentFips (from fipsByCode(hudRows)) because parseWorkbook never keeps the fips"
  - "rollHistory refuses a new fiscal year that is not later than the one on file"
requirements-completed: [DATA-13, DATA-14, DATA-15]
duration: 25min
completed: 2026-12-24
---

# Phase 29 Plan 01: FMR data v2 formats and pure rules Summary

Pure rules for the three version-2 FMR files: Small Area and name-based prior-year workbook parsers, builders/renderers/decoders/checkers for fmr.json v2, safmr.json and history.json, history identity and roll, and the size/stale/unlisted/same-year gate as a pure function.

## Tasks

| Task | Commit | Result |
|------|--------|--------|
| 1. Reader caps and parsers | 00bf9a7e | MAX_ROWS 200,000, MAX_CELLS 2,500,000 (checks kept, oversize tests re-aimed, a 933,696-cell sheet is accepted); parseSafmrWorkbook, parsePriorYearWorkbook |
| 2. fmr v2 and safmr builders, checkers | 8f4cc047 | renderFmr/checkFmrFile v2, buildSafmrObject/renderSafmr/checkSafmrFile, decodeFmr/decodeSafmr |
| 3. History and gate | cdd71a8b | buildHistory, rollHistory, renderHistory, checkHistoryFile, DATA_LIMITS, TOTAL_LIMIT, gzLen, checkDataDir |

## Verification

- `pnpm vitest run scripts/lib/hud-fmr-rules.test.ts scripts/lib/xlsx-mini.test.ts`: 2 files, 221 tests passed.
- Also green: `scripts/hud-fmr-docs.test.ts`, `packages/core/src/markets/fmr.test.ts`, `apps/web/src/lib/data/hud/load.test.ts` (122 tests; committed data and web loader still v1).
- Prettier check and ESLint clean on `scripts/lib`.
- `scripts/gen-hud-fmr.test.ts` was not run: the plan marks it red until plan 02 Task 3.
- The module stays pure: no `node:fs`, no clock (asserted by a test that reads the source).

## Deviations from Plan

**1. [Rule 1 - Bug] Planted-failure tests exposed double-reporting in the checkers.** A malformed `zipArea` also reported every area as unreferenced, and a bad safmr `zips` list also failed the `multi` range. Both now skip the dependent check when the list they depend on is malformed, so one defect gives one problem. Commits 8f4cc047.

**2. [Rule 3 - Blocking] Quadratic email pattern on a long alphanumeric run.** The real-data guard's email regex is quadratic on a single 900,000-character hex string, which hung the oversize-file test. The planted file now holds the random hex as 64-character strings. No production change.

**3. Added helpers not named in the plan:** `fipsByCode`, `safmrAreaCodes`, `SAFMR_FILE_PATH`, `HISTORY_FILE_PATH`, `SAFMR_HEADER` (needed by plan 02 callers and the tests).

## Known Stubs

None.

## Threat Flags

None. All T-29-01 to T-29-05 mitigations are in place and tested (caps raised not removed, strict cell regexes and 90/110 derivation, 10-digit and findProblems on every file, staleness plus same-year rule, identity-equality gaps).

## Self-Check: PASSED

Commits 00bf9a7e, 8f4cc047 and cdd71a8b exist; the four listed files are modified and committed.
