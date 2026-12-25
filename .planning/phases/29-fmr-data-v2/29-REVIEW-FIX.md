---
phase: 29-fmr-data-v2
fixed_at: 2026-12-25T19:43:44Z
review_path: .planning/phases/29-fmr-data-v2/29-REVIEW.md
iteration: 1
findings_in_scope: 9
fixed: 8
skipped: 1
status: partial
---

# Phase 29: Code Review Fix Report

**Fixed at:** 2026-12-25T19:43:44Z
**Source review:** .planning/phases/29-fmr-data-v2/29-REVIEW.md
**Iteration:** 1

**Summary:**

- Findings in scope: 9 (CR-01, WR-01 to WR-08; the five Info findings were out of scope)
- Fixed: 8
- Skipped: 1 (WR-08, needs an owner decision)

The three committed data files in `apps/web/static/data/hud-fmr/` were not regenerated or edited.
`node scripts/gen-hud-fmr.mjs --check` still exits 0 on them with the same sizes as before
(fmr 88,383; safmr 171,133; history 102,994; total 362,510 bytes gzip).

## Fixed Issues

### CR-01: A four-digit year in a workbook file name is read as fiscal year 2020, and the history is written under that year

**Status:** fixed: requires human verification (logic change)
**Files modified:** `scripts/lib/hud-fmr-rules.mjs`, `scripts/gen-hud-fmr.mjs`, `scripts/lib/hud-fmr-rules.test.ts`, `scripts/gen-hud-fmr.test.ts`
**Commit:** f3f79919
**Applied fix:** Added one exported `nameFiscalYear` in the rules module (two or four digits, the
year must end at a non-digit) and used it for both the CLI's file-name check and the
`source.workbook` rule in `--check`. History workbook names are now bounded to
`fiscalYear - 4 .. fiscalYear - 1`; the refusal message changed to "must carry a fiscal year from
2023 to 2026". Tests: a unit table for `nameFiscalYear`; a CLI test with `FY2026_FMRs.xlsx` and
`fy2027_safmrs.xlsx` (years `[2026, 2027]`, `--check` green); a CLI test refusing an FY20 history
workbook. Both CLI tests failed on the old code.

### WR-01: The yearly roll carries figures from an on-disk history it never validates

**Status:** fixed: requires human verification (logic change)
**Files modified:** `scripts/gen-hud-fmr.mjs`, `scripts/gen-hud-fmr.test.ts`
**Commit:** 19465b16
**Applied fix:** Before rolling, the generator runs `checkDataDir` on the files in the output
directory, judged at the old set's own effective date, and refuses with "files on disk are
defective: ..." on any problem. Only the three data file names are read, so a stray file in the
directory is not what trips it. Test: the reviewer's case (one year named, two years of rents)
now exits 1 and leaves the directory byte-identical; it exited 0 on the old code.

### WR-02: `lookupSmallArea` returns the metro figure when the Small Area file failed to load

**Status:** fixed: requires human verification (contract change)
**Files modified:** `packages/core/src/markets/fmr.ts`, `packages/core/src/markets/fmr.test.ts`
**Commit:** 3077fdd8
**Applied fix:** `lookupSmallArea(fmr, null, zip, column)` now returns `not-on-file` when
`needsSafmr(fmr, zip)` is true; the metro figure answers without the Small Area file only for a
`noSmall` area. Callers: grep found none outside the tests (Phase 30 is the first consumer), so
no caller needed a change. Note for Phase 30: sample data from `sampleFmrData` has no `noSmall`
list, so with `safmr = null` every sample ZIP now reads `not-on-file` through this function.

### WR-03: `historyRows` has no fiscal-year guard, unlike `lookupSmallArea`

**Status:** fixed: requires human verification (contract change)
**Files modified:** `packages/core/src/markets/fmr.ts`, `packages/core/src/markets/fmr.test.ts`, `apps/web/src/lib/data/hud/loadHistory.test.ts`
**Commit:** 8665cb24
**Applied fix:** `historyRows(history, areaCode, fiscalYear)` takes the `fmr.json` year as a
required third argument and returns no rows when the history is from another year. Every caller
(two test files; no app code calls it yet) was updated. New test for the mismatch.

### WR-04: The county workbook header pin names `pop2024`, so next year's refresh is refused

**Status:** fixed
**Files modified:** `scripts/lib/hud-fmr-rules.mjs`, `scripts/lib/hud-fmr-rules.test.ts`, `docs/HUD-FMR-REFRESH.md`
**Commit:** 2efa9260
**Applied fix:** `parseWorkbook` pins the population column by pattern (`pop` plus four digits) and
every other column exactly as before. The "alias list" sentence in the document was replaced with
a true one. Tests: `pop2025` is accepted (failed before); a population column with no year is
still refused.

### WR-05: Tests pin FY2027 values of the committed files, so a correct refresh turns the suite red

**Status:** fixed
**Files modified:** `apps/web/src/lib/data/hud/realFiles.test.ts`, `apps/web/tests/e2e/hud-fmr.spec.ts`, `docs/HUD-FMR-REFRESH.md`
**Commit:** 87a555b9
**Applied fix:** The real-file test now takes the year from the file, checks that the history ends
at the `fmr.json` year with at most five years, and uses lower bounds for the counts (more than
2,000 areas, more than 30,000 Small Area ZIPs). The round-trip comparisons against the raw lists
are unchanged, so no integrity check was loosened. The e2e reads the year and the Tulsa (ZIP 74103)
figure from the committed file. `scripts/hud-fmr-docs.test.ts` stays pinned on purpose (it ties the
document to the files), and the refresh document now has a step that says to update the document
and that test in the same commit. No test can be shown failing before for this one without FY2028
data; the hud-fmr e2e spec was run on the root build (13 of 13 passed).

### WR-06: A failed restore inside `writeSet` abandons the remaining restores and escapes uncaught

**Status:** fixed
**Files modified:** `scripts/gen-hud-fmr.mjs`, `scripts/gen-hud-fmr.test.ts`
**Commit:** a5f15f6b
**Applied fix:** Each file is restored inside its own try, and the message names every file that
could not be restored ("write failed (...) and restore failed for ...; restore the .bak files by
hand"). On the success path a backup that cannot be removed is reported instead of thrown.
`writeSet` is now exported so it can be tested in process. Test: a planted rename failure for the
last file plus a planted restore failure for `fmr.json`; the other two files come back with no
`.bak` or `.tmp` left. On the old code the same test threw out of `writeSet`. The test uses a
pass-through mock of `node:fs` in `gen-hud-fmr.test.ts`; the spawned-CLI tests are unaffected.
The success-path branch (a `.bak` that cannot be removed) has no test.

### WR-07: Nothing checks that a ZIP in a `noSmall` area is absent from `safmr.json`

**Status:** fixed
**Files modified:** `scripts/lib/hud-fmr-rules.mjs`, `scripts/lib/hud-fmr-rules.test.ts`
**Commit:** 94292f78
**Applied fix:** `checkDataDir` now fails with "ZIP nnnnn is in a noSmall area but has a Small Area
row". The rule runs in `--check`, before the generator writes, and (through WR-01) before a roll.
The unit-test fixture for the clean set had exactly this condition (ZIP 30002), so the clean set
now leaves that Small Area row out and a new test plants it. The committed FY2027 files pass.

## Skipped Issues

### WR-08: The documented path for a mid-year HUD revision is refused by the generator

**File:** `docs/HUD-FMR-REFRESH.md:163-165`, `scripts/lib/hud-fmr-rules.mjs:772-774`
**Reason:** skipped: needs an owner decision. REVIEW.md offers two fixes and recommends neither:
allow a same-year roll that replaces the last year, or keep the refusal and change the document to
say a revision needs the bootstrap command with all four prior-year workbooks. The first changes
what the generator accepts and reverses a refusal an existing test pins on purpose
(`gen-hud-fmr.test.ts`, "refuses a year that is not later"); the second makes a routine revision a
five-workbook job. Nothing was changed. The sentence "Re-run the same steps with the revised
workbooks" in the document is therefore still wrong today: those steps exit 1 with "the new fiscal
year must be later than the one on file".
**Original issue:** The document says a revised FMR release is handled by re-running the same
steps, and `rollHistory` refuses a roll to the same fiscal year.

## Verification run

Run on `main` after the eight commits:

- `pnpm check`: exit 0 (web 3,365 files, extension 1,067 files, 0 errors, 0 warnings; core and brand `tsc` clean).
- `pnpm lint`: exit 0, 0 errors, 1 warning that was there before (`apps/web/src/lib/ai/ui/GenerationPanel.svelte:83`, unused eslint-disable).
- `pnpm vitest run scripts packages/core/src/markets apps/web/src/lib/data apps/web/src/lib/precache-filter.test.ts`: 99 files passed, 2,651 tests passed, 0 failed.
- `node scripts/gen-hud-fmr.mjs --check`: exit 0, "HUD data OK: FY2027, 2423 areas, 24963 ZIPs, safmr 38601 ZIPs, history 2023,2024,2025,2026,2027; gzip fmr 88383 safmr 171133 history 102994 total 362510".
- `playwright test hud-fmr.spec.ts --project root` on a fresh root build: 13 of 13 passed.

Not run: the full e2e suite (about 40 minutes), the `sub` and `configured` e2e projects, the full
`pnpm test:unit`, and `pnpm verify`.

---

_Fixed: 2026-12-25T19:43:44Z_
_Iteration: 1_
