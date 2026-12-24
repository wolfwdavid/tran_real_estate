---
phase: 29-fmr-data-v2
plan: 04
subsystem: data
tags: [hud-fmr, loaders, real-data, precache]
requires: [29-01, 29-02, 29-03]
provides:
  - parseHudFmr (v2 wire format to FmrData), parseHudSafmr, parseHudHistory
  - loadHudSafmr, loadHudHistory (lazy, memoized, null on failure)
  - real fmr.json (v2), safmr.json, history.json generated from the FY23-FY27 workbooks
affects: [29-05]
key-files:
  created:
    - apps/web/src/lib/data/hud/loadSafmr.ts
    - apps/web/src/lib/data/hud/loadHistory.ts
    - apps/web/src/lib/data/hud/loadSafmr.test.ts
    - apps/web/src/lib/data/hud/loadHistory.test.ts
    - apps/web/src/lib/data/hud/realFiles.test.ts
    - apps/web/static/data/hud-fmr/safmr.json
    - apps/web/static/data/hud-fmr/history.json
  modified:
    - apps/web/src/lib/data/hud/load.ts
    - apps/web/src/lib/data/hud/load.test.ts
    - apps/web/src/lib/data/index.ts
    - apps/web/static/data/hud-fmr/fmr.json
    - apps/web/src/lib/precache-filter.ts
    - apps/web/src/lib/precache-filter.test.ts
    - scripts/service-worker-guard.test.ts
    - apps/web/tests/e2e/hud-fmr.spec.ts
key-decisions:
  - "decodeDeltas and zipText live in load.ts and are imported by loadSafmr.ts; noSmall is an absolute ascending list on disk and passes through unchanged"
  - "New loaders chain from Promise.resolve().then so a synchronous throw from fetch still clears the memo after it is set"
  - "realFiles.test.ts re-decodes the raw lists inline instead of importing the generator's .mjs (that import pulled the script into svelte-check: 176 errors)"
requirements-completed: []
duration: 25min
completed: 2026-12-24
---

# Phase 29 Plan 04: Loaders and real v2 data Summary

The web side reads the version 2 files: fmr.json decodes to the unchanged FmrData, and two lazy loaders fetch safmr.json and history.json from fixed URLs and resolve null on any failure. The real three-file set was generated from the real FY23-FY27 workbooks and passes `--check`.

## Tasks

| Task | Commit | Result |
| ---- | ------ | ------ |
| 1. v2 loader plus loadSafmr and loadHistory | da3f51d3 | 54 stub tests pass; v1 and v3 rejected |
| 2. Generate real files, round-trip test | eef597ba | `--check` exit 0; 62 hud tests pass |
| 3. Precache pins, e2e v2 stub | 93284a05 | 19 unit tests pass; hud-fmr e2e 13/13 (project `root`) |

## Measurements (gzip level 9, 1 KB = 1,000 bytes)

| File | Raw bytes | gzip default | gzip level 9 | Limit |
| ---- | --------- | ------------ | ------------ | ----- |
| fmr.json | 355,004 | 89,732 | 88,383 | 100,000 |
| safmr.json | 857,516 | 173,281 | 171,133 | 400,000 |
| history.json | 312,956 | 103,115 | 102,994 | 120,000 |
| total | 1,525,476 | 366,128 | 362,510 | 450,000 |

- v1 baseline 156,007 default / 152,312 level 9; new fmr.json is 66,624 default / 63,929 level 9 smaller (the checker prints -68,617 against its 157,000 reference).
- safmr covers 38,601 ZIPs, so every ZIP ships and the designated-metros fallback is not built.
- Counts: 2,423 fmr areas, 24,963 fmr ZIPs, 8,796 spanning, years 2023-2027, no year left out.
- Generator stdout: `HUD data OK: FY2027, 2423 areas, 24963 ZIPs, safmr 38601 ZIPs, history 2023,2024,2025,2026,2027; gzip fmr 88383 safmr 171133 history 102994 total 362510; fmr vs v1.3 baseline 157000: -68617`.
- Workbook: 2,606 areas, 33,791 ZIPs seen, 24,963 matched, 8,796 spanning, 32 unresolved, match share 73.9%.
- History gaps (areas): FY2023 198 code or name + 12 county/town set; FY2024 196 + 12; FY2025 196 + 11; FY2026 2 + 8.
- Input sha256 (not in the files): FY27_FMRs.xlsx 423d1c6f8ef285a0fec63526768245396ec6fca0c9a086f21f709cc0ac89d1b7; FY27_safmrs.xlsx 532d862a0a95ebb6ef7ff35a9a12924d2451a5fc985ca57a83fc334f229f0a8a; tab20 county 3ed41278d637dc249e0323306f68be8a6c234e3090f4de88ef328dee71aeaaaf; tab20 cousub 406d2f1b11692a185e930e53f63a68951e5b64dbb7b0cf201a934a8e54aee27b; FY23_revised 91e2fbb54228f45c5045f35dec5414664ccfe9021817c1021c6e186d1595cf9e; FY24 9f6b3d53b7d53bf3a0285caf0874bd6e61d0ed0a906e6e355776080eef1f1127; FY25_revised 10e70da5b4d8ce7d938e460730abda052e71255c4bc5e9a95bec601c2d49b5db; FY26_revised 0b130fd046c7bedbee5d206ab55654d390d27da423ff22e307e0698fbb56ad9c.
- Full stdout also at the scratchpad file 29-04-generate.txt.

## Verification

- `pnpm vitest run apps/web/src/lib/data/hud apps/web/src/lib/precache-filter.test.ts scripts/service-worker-guard.test.ts`: 7 files, 81 tests passed.
- `node scripts/gen-hud-fmr.mjs --check` exit 0; `pnpm fixtures:check` green.
- `pnpm build:root` then `pnpm --filter web exec playwright test hud-fmr.spec.ts --project=root --workers=2`: 13 passed (includes the real-file test, Tulsa 74103 at $1,229).
- svelte-check 0 errors; Prettier (code only, never the data files) and ESLint clean on touched code.
- `grep -c "[0-9]\{10,\}"` prints 0 for all three data files; no workbook in git; no CSP file touched.

## Deviations from Plan

**1. [Rule 1 - Bug] e2e real-file test read the v1 shape**
- Found during: Task 3 e2e run
- Issue: the "real committed file" test in hud-fmr.spec.ts (not only STUB_FILE) parsed fmr.json as v1 and failed on the v2 file.
- Fix: reads deltas, zipArea and row areas.
- Files: apps/web/tests/e2e/hud-fmr.spec.ts; commit 93284a05.

**2. [Rule 3] realFiles.test.ts decodes inline**
- The plan did not name a decoder source; importing the generator's .mjs broke svelte-check, so it re-decodes the raw lists in the test. Task 1's typecheck error on `asset('data/hud-fmr/safmr.json')` cleared once the real files existed (asset paths are typed from static/).

The e2e was run on project `root` only (not `sub`).

## Known Stubs

None.

## Threat Flags

None. No new host, dependency, route import or request URL variable.

## Self-Check: PASSED

Commits da3f51d3, eef597ba, 93284a05 exist; all listed files present.
