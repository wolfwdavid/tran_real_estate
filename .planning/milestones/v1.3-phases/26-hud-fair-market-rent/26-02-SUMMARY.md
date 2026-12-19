---
phase: 26-hud-fair-market-rent
plan: 02
subsystem: scripts
tags: [hud, fmr, xlsx, generator-rules, vitest]
requires:
  - phase: 26-hud-fair-market-rent
    provides: "26-01 core twins (federalFiscalYear, SAMPLE_ZIP3) for the parity test"
provides:
  - "scripts/lib/xlsx-mini.mjs readXlsxRows (zip + zlib only, first sheet)"
  - "scripts/lib/make-xlsx.mjs makeXlsx and makeZip (test support)"
  - "scripts/lib/hud-fmr-rules.mjs staleness, parseWorkbook, joinZips, coverageProblems, buildFmrObject, renderFmr, checkFmrFile"
affects: [26-03, 26-04, 26-11]
tech-stack:
  added: []
  patterns: ["pure rules + thin CLI (real-data-rules.mjs split)", "omit on ambiguity, hard-fail on unexpected shape"]
key-files:
  created:
    - scripts/lib/xlsx-mini.mjs
    - scripts/lib/make-xlsx.mjs
    - scripts/lib/xlsx-mini.test.ts
    - scripts/lib/hud-fmr-rules.mjs
    - scripts/lib/hud-fmr-rules.test.ts
  modified: []
key-decisions:
  - "A ZIP touching two or more resolved areas is spanning even if another piece is unresolved; any other unresolved piece (or a New England ZIP with no town piece) makes it unresolved"
  - "renderFmr sorts ZIP keys itself: JS objects put integer-like keys ('30001') ahead of '02001', so Object.entries order is not ZIP order"
  - "The file has a top-level notice plus source {workbook, zctaCounty, zctaCousub}; no digests, no fips"
  - "buildFmrObject throws when two workbook rows give one HUD area code different names or rents (none in the real FY2027 file)"
requirements-completed: []
duration: 60min
completed: 2026-12-17
---

# Phase 26 Plan 02: Generator rules and xlsx reader Summary

**A built-ins-only xlsx reader plus pure staleness, strict ZIP-to-area join, coverage floor and file-integrity rules for the HUD generator, 115 tests and 24 observed mutations, all red then green.**

DATA-09 is intentionally NOT marked complete (owner UAT first).

## Task Commits

1. Task 1, reader, builder, test: `5e2fbe94` (feat)
2. Task 2, rules and test: `61d152ba` (feat); follow-ups `b0ea65f5` (timezone-independent test titles) and `a42a6e0c` (no `any` in the test helpers, lint)
3. Task 3, mutation proof: no source change, evidence below

## Test counts

`xlsx-mini.test.ts` 12 passing, `hud-fmr-rules.test.ts` 103 passing, `scripts/test-lanes.test.ts` 19 passing. `pnpm check` 0 errors, `pnpm lint` 0 errors (one pre-existing warning in `GenerationPanel.svelte`). `package.json`, `pnpm-lock.yaml` and `tooling/vitest/lanes.ts` unchanged (both new test files sit in the default parallel `scripts` lane).

## Real-workbook sanity check (read only, scratch script outside the repo, not a test)

`readXlsxRows` on `../hud-source/FY27_FMRs.xlsx`: 4,765 rows (header + 4,764), every row 14 cells, header equal to D-23, `fips` kept as text with its leading zero (`0100199999`, `0911001080`). `parseWorkbook` accepts all 4,764 rows; 2,606 distinct HUD area codes with no name or rent conflict; 1,603 New England rows, none with subdivision `99999`; no non-New-England row has a subdivision other than `99999`; no county key maps to two areas. Nothing was generated or written.

## Mutation evidence

Each mutation applied to `hud-fmr-rules.mjs`, then `pnpm exec vitest run scripts/lib/hud-fmr-rules.test.ts --maxWorkers=2`, then `git checkout -- scripts/lib/hud-fmr-rules.mjs`. Final run 103 passed, diff empty. (Test titles that embed a date are shown here with the ISO date; the first run printed them in local time before `b0ea65f5`.)

| Id | Mutation | Red: failing tests (examples) | Green after revert |
|----|----------|-------------------------------|--------------------|
| M1 | `<` to `<=` on grace end | 2: `staleness > fails FY2027 from exactly 60 days after 1 October 2027`; `checkFmrFile > fails a stale file on 2027-11-30 and warns on 2027-11-29` | yes |
| M1 | `GRACE_DAYS = 0` | 5: `constants > pins the grace period...`; `FY2027 on 2027-11-29T23:59:59Z is ok with a warning and a deadline`; ... | yes |
| M1 | `GRACE_DAYS = 365` | 6: `constants > pins the grace period...`; `fails FY2027 from exactly 60 days after 1 October 2027`; ... | yes |
| M1 | drop `fileFy === cur - 1` | 2: `staleness > gives no grace to a file two years behind`; `checkFmrFile > fails a FY2029 file on 2026-12-16 and a FY2025 file on 2026-10-01` | yes |
| M2 | `getUTCMonth() >= 10` | 4: `federalFiscalYear > 2026-10-01 is FY2027`; `script and core twins agree > federalFiscalYear matches core on 2026-10-01`; `allows exactly one year ahead`; ... | yes |
| M2 | `getUTCMonth() >= 8` | 3: `federalFiscalYear > 2026-09-30 is FY2026`; `twins agree ... 2026-09-30`; `FY2027 on 2027-09-30 is ok without a warning` | yes |
| M3 | delete the `cur + 1` branch | 2: `staleness > fails a file more than one year ahead as a typo`; `checkFmrFile > fails a FY2029 file on 2026-12-16 ...` | yes |
| M5 | first area wins (never span) | 5: `joinZips > omits a ZIP touching two areas: no first-wins (M5)`; `omits a ZIP when a minority area differs: no majority rule (M5)`; `omits a New England ZIP whose towns are in two areas`; ... | yes |
| M5 | majority area wins | 1: `joinZips > omits a ZIP when a minority area differs: no majority rule (M5)` | yes |
| M6 | require a single county | 3: `joinZips > keeps a ZIP whose several counties all share one area (M6)`; `leaves a ZIP unresolved when a county is missing...`; `checkFmrFile > round-trips ...` | yes |
| M7 | county join for state 25 | 6: `joinZips > joins New England through towns, not counties (M7)`; `does not match a New England ZIP on a county row`; `ignores the county part of the key in New England`; ... | yes |
| M7 | town key includes the county part | 4: `joins New England through towns, not counties (M7)`; `ignores the county part of the key in New England (Connecticut planning regions)`; ... | yes |
| M8 | remove the sample-prefix skip in `joinZips` | 1: `joinZips > never lets a sample-prefix ZIP into any output (M8)` | yes |
| M25 | rent length rule removed | 2: `reports exactly one problem for a rent array of length 4` and `... length 6` | yes |
| M25 | index-range rule removed | 2: `... a zips index past the end`, `... a negative zips index` | yes |
| M25 | unreferenced-area rule removed | 1: `... an area no ZIP references` | yes |
| M25 | duplicate-ZIP rule removed | 1: `detects a ZIP twice in zips on the raw text` | yes |
| M25 | workbook-FY rule removed | 1: `... a workbook FY that disagrees` | yes |
| M25 | Census-URL rule removed | 2: `... a missing Census URL`, `... a non-https Census URL` | yes |
| M25 | 10-digit rule removed | 2: `reports a 10-digit run the phone rule would not flag`; `reports a planted 10-digit string (M22)` | yes |
| M25 | ZIP-in-both-lists rule removed | 1: `... a ZIP in both lists` | yes |
| M25 | sample-prefix-in-zips rule removed | 1: `... a sample-prefix ZIP in zips` | yes |
| M26 | `COVERAGE_FLOOR = 0` | 2: `constants > pins ... coverage floor`; `coverageProblems (M26) > fails below the floor` | yes |
| M26 | per-state zero rule removed | 7: `fails when New England state 09/23/25/33/... has zero matches`; `fails for a New England state missing from the stats` | yes |

No mutation stayed green, so no test had to be added after the fact. M22's planted 10-digit string is also asserted at this level (it is caught by both the `\d{10,}` rule and the real-data guard's phone rule; the case with `1000000000` isolates the `\d{10,}` rule).

## Deviations from Plan

**1. [Rule 1 - Bug] Object key order of ZIP keys in `renderFmr`**
- Found during: Task 2 first run (round-trip test)
- Issue: `Object.entries` puts integer-like keys such as `30001` before `02001`, so the first draft rendered ZIPs out of order and would have made the committed file diff unstable.
- Fix: `renderFmr` sorts the keys explicitly; the test checks line order in the rendered text.
- Files: `scripts/lib/hud-fmr-rules.mjs`, `scripts/lib/hud-fmr-rules.test.ts`; commit `61d152ba`.

**2. [Rule 1 - Bug in own test] Spanning vs unresolved expectation in a stats test**
- A ZIP with one resolved area plus one unresolved county is unresolved, not spanning; the draft expectation was wrong. Test corrected before commit.

**3. Lint and test-title follow-ups** (`b0ea65f5`, `a42a6e0c`): local-time date titles replaced by ISO titles; `any` replaced by a small `Doc` type to satisfy `@typescript-eslint/no-explicit-any`. No logic change; mutation results above are unaffected (re-run: 103 passed).

**4. Plan interpretation notes**: the relative import of core TS from the scripts project worked, so the parity test imports `fmr.ts` directly (no literal fallback was needed). `buildFmrObject` takes one options object (`fiscalYear, effective, workbookName, censusUrls, notice, hudRows, matched, spanning`) and `staleness` returns an extra `deadline` ISO date inside the grace window so `--check` can print the refresh date; plan 26-03 uses both.

## Auth gates

None.

## Known Stubs

None.

## Threat Flags

None. The xlsx reader caps inflate output at 64 MiB and checks declared sizes (T-26-07 stays accepted, with a cheap cap added).

## Self-Check: PASSED

- The five files exist under `scripts/lib/`; `grep -rn "make-xlsx" scripts --include=*.mjs` finds only `make-xlsx.mjs` itself.
- `grep "new Date()\|Date.now" scripts/lib/hud-fmr-rules.mjs` prints nothing; tests contain no `performance.now` or `Date.now`.
- Commits `5e2fbe94`, `61d152ba`, `b0ea65f5`, `a42a6e0c` exist.
