---
phase: 26-hud-fair-market-rent
plan: 04
subsystem: data
tags: [hud, fmr, precache, service-worker, data-file]
requires:
  - phase: 26-hud-fair-market-rent
    provides: "26-03 generator CLI and --check"
provides:
  - "apps/web/static/data/hud-fmr/fmr.json: real FY2027 file (2423 areas, 24963 matched ZIPs, spanZips)"
  - "isPrecacheable excludes hud-fmr/ (D-14)"
affects: [26-05, 26-11]
tech-stack:
  added: []
  patterns: ["path-segment-anchored precache exclusion"]
key-files:
  created:
    - apps/web/static/data/hud-fmr/fmr.json
  modified:
    - apps/web/src/lib/precache-filter.ts
    - apps/web/src/lib/precache-filter.test.ts
    - scripts/service-worker-guard.test.ts
    - apps/web/tests/e2e/pwa.spec.ts
    - .prettierignore
key-decisions:
  - "Generator ran clean on real inputs with no rule weakened and no hand edit; Connecticut matched (263 ZIPs)"
requirements-completed: []
duration: 40min
completed: 2026-12-17
---

# Phase 26 Plan 04: Precache exclusion and the real FY2027 data file Summary

**The service worker can no longer precache `hud-fmr/`, and the real FY2027 file (2423 areas, 24963 ZIPs matched, 73.9 percent) is committed and passes `--check`, `pnpm guard` and `pnpm secrets:scan`.**

DATA-08 and DATA-09 are intentionally NOT marked complete (owner UAT first).

## Task Commits

1. Task 1, precache exclusion (filter, filter test, service-worker guard test, pwa spec, one commit): `8d419a55`
2. Task 2, real file and `.prettierignore`: `9552dad5`
3. Comment size correction in `precache-filter.ts`: `c7fe0f81`
4. Task 3: no source change (evidence below)

## Source facts (for plan 26-11 refresh doc)

| File | URL | Bytes | sha256 |
|------|-----|-------|--------|
| FY27_FMRs.xlsx (not downloaded by me, outside repo) | HUD User | 375,708 | 423d1c6f8ef285a0fec63526768245396ec6fca0c9a086f21f709cc0ac89d1b7 |
| tab20_zcta520_county20_natl.txt | https://www2.census.gov/geo/docs/maps-data/data/rel2020/zcta520/tab20_zcta520_county20_natl.txt | 6,821,287 | 3ed41278d637dc249e0323306f68be8a6c234e3090f4de88ef328dee71aeaaaf |
| tab20_zcta520_cousub20_natl.txt | https://www2.census.gov/geo/docs/maps-data/data/rel2020/zcta520/tab20_zcta520_cousub20_natl.txt | 16,262,349 | 406d2f1b11692a185e930e53f63a68951e5b64dbb7b0cf201a934a8e54aee27b |

Both Census files downloaded with `curl -fsSL` into `hud-source/` (outside the repo, both sizes match the plan). Digests are not in `fmr.json`.

## Real generation numbers

Areas in workbook 2606; areas written 2423; ZIPs seen 33,791; matched 24,963; spanning 8,796; unresolved 32; match share 73.9 percent (floor 65).

| State | Matched | Spanning | Unresolved |
|-------|---------|----------|------------|
| CT (09) | 263 | 19 | 6 |
| ME (23) | 399 | 20 | 8 |
| MA (25) | 494 | 33 | 13 |
| NH (33) | 224 | 23 | 0 |
| RI (44) | 74 | 6 | 1 |
| VT (50) | 227 | 38 | 0 |

The Connecticut risk (A3) did not materialise. File size: 803,814 bytes raw, 153,687 bytes gzipped (`gzip -9`), compact JSON.

Checks: `--check` prints `HUD FMR file OK: FY2027, 2423 areas, 24963 ZIPs`; `pnpm guard` passed (2467 files); `grep -cE "[0-9]{10,}"` prints 0; `pnpm secrets:scan` no leaks (1890 commits, and the pre-commit scan of the 803 KB file); `git ls-files apps/web/static/data/hud-fmr` lists exactly `fmr.json`. Tulsa spot check: `METRO46140M46140`, "Tulsa, OK HUD Metro FMR Area", rent 947, 1007, 1229, 1611, 1882 (matches D-23). `pnpm check` 0 errors; `pnpm lint` 0 errors (the one pre-existing GenerationPanel warning).

## Tests and e2e

- `precache-filter.test.ts` 5 passed; `service-worker-guard.test.ts` 13 passed.
- After a fresh `pnpm build:root`, `pwa.spec.ts` on project root, `--workers=2`: 8 passed.

## Mutation evidence

| Id | Mutation | Red | Green |
|----|----------|-----|-------|
| M18 | replace the `hud-fmr` clause with `true` | `precache-filter.test.ts > the HUD fair market rent file is not precached, with or without a leading slash` (1 failed); `service-worker-guard.test.ts > a Kit 3 manifest assets list drops .nojekyll and .well-known, keeps real files` (1 failed) | after `git checkout`: 5 passed and 13 passed. The pwa spec was not run on the mutated build. My first mutation attempt was a syntax error (both files failed to load); it was redone as a real one |
| M22 on real file | scratchpad copy with a 10-digit run planted (assembled from fragments), `--check --file <copy>` | exit 1, two problems: `file holds a run of 10 or more digits (fips?)` and `real-looking US phone (use 555-01xx)` (both layers) | copy deleted; `--check` on the committed file passes. I did not run `guard-real-data.mjs` separately; the second problem is its `findProblems` message through `--check` |

## Deviations from Plan

**1. File size above the plan's bound (finding, not fixed).** The plan expected about 500 KB raw and set "under 600 KB raw" as the acceptance bound. The real file is 803,814 bytes raw (153,687 gzipped). I did not change the format or drop anything to meet the bound; it is compact JSON already and the file is excluded from precache, so install cost is unaffected, but the owner or plan 26-11 should accept the larger figure. Comment in `precache-filter.ts` corrected (`c7fe0f81`); other plans that cite about 500 KB or 125 KB were not touched.

**2. `pnpm exec prettier --check .prettierignore` errors** ("No parser could be inferred"); that command in the plan cannot work on this file. `pnpm lint` (which honours the ignore) passes.

Otherwise executed as written.

## Auth gates

None.

## Known Stubs

None.

## Threat Flags

None.

## Not verified

- The pwa spec was not run against the mutated (M18) build.
- The workbook's origin and authenticity (it was supplied in `hud-source/`); only its size was confirmed (375,708) and its sha256 recorded.

## Self-Check: PASSED

- `fmr.json` exists; commits `8d419a55`, `9552dad5`, `c7fe0f81` exist; no planted file remains; `git status` shows only the unrelated `.planning/config.json`.
