---
phase: 26-hud-fair-market-rent
plan: 06
subsystem: data
tags: [hud, fmr, fixtures, sample-mode, generator]
requires:
  - phase: 26-hud-fair-market-rent
    provides: "26-05 loader and barrel; core sampleFmrData"
provides:
  - "apps/web/src/lib/data/fixtures/fmr.json: three invented areas on the sample ZIP prefixes, generated"
  - "apps/web/src/lib/data/hud/sample.ts: loadSampleFmr(fiscalYear) via dynamic import"
affects: [26-07, 26-08]
tech-stack:
  added: []
  patterns: ["fixture registry set (generator, regenerated files, pinned test) in one commit", "lazy sample chunk outside FixtureSet"]
key-files:
  created:
    - apps/web/src/lib/data/fixtures/fmr.json
    - apps/web/src/lib/data/hud/sample.ts
    - apps/web/src/lib/data/hud/sample.test.ts
  modified:
    - scripts/gen-fixtures.mjs
    - scripts/gen-fixtures.test.ts
    - apps/web/src/lib/data/fixtures/meta.json
    - apps/web/src/lib/data/index.ts
key-decisions:
  - "fmr.json is not part of FixtureSet, loadFixtureSet or fixture-fetch; fixture-fetch.ts is untouched"
requirements-completed: []
duration: 45min
completed: 2026-12-17
---

# Phase 26 Plan 06: Sample FMR fixture and loader Summary

**Invented Fair Market Rents exist only for the six invented sample ZIPs (74201, 74203, 70201, 70204, 85801, 85806), are generated and byte-checked like every sample fixture, and load lazily through the barrel.**

DATA-08 is intentionally NOT marked complete (owner UAT first).

## Task Commits

1. Task 1, registry set (generator, fmr.json, meta.json, pinned test): `e69858bf`
2. Task 2, sample loader, test, barrel line: `085b0284`
3. Task 3: no source change (evidence below)

## Fixture facts

Three areas (`fmr-742`, `fmr-702`, `fmr-858`), names "<City>, <ST> Sample Area" (no "HUD"), five ascending hand-chosen whole-dollar rents each (invented, no HUD figure), no fiscalYear key. `meta.json` counts gain `fmrAreas: 3`. `node scripts/gen-fixtures.mjs --check` prints `Fixtures match generator output (7 files)`.

## Tests

- `gen-fixtures.test.ts` 10 passed (seven-name list, `(7 files)`, `fmrAreas`, new fmr.json shape test); `fixtures-guard.test.ts` 49 passed (fmr.json is now in the plant loops); `hud` folder 27 passed (22 loader, 5 sample); `test-lanes.test.ts` 19 passed.
- `pnpm check` 0 errors; `pnpm lint` 0 errors (pre-existing GenerationPanel warning); `pnpm guard` passed; no dependency change.
- One plain `pnpm test:unit`: 424 files, 8,523 tests; 8,522 passed and 1 failed: `test-lanes.test.ts > repo sweep > every rule reports nothing across all tracked and untracked-not-ignored files` with `Test timed out in 5000ms` under full parallel load (285 s run). Rerun alone: 19 passed, and that sweep test takes 3.95 s alone (limit 5 s). Not a flake I can dismiss: the sweep scans every tracked file including the new 800 KB `fmr.json`, so the margin under load is thin. I did not measure its time before this phase. Flagged for the owner; no timeout was raised.

## Mutation evidence (M23)

| Variant | Mutation | Red | Green |
|---------|----------|-----|-------|
| a | real ZIP 74103 planted in one `zipCodes` array | `fixtures-guard`: 7 failed (`fmr.json yields no guard problems` and six `fmr.json: planted ... is flagged` rows); `pnpm guard`: `fixture ZIP 74103 at $.areas[0].zipCodes[1] is outside sample prefixes 742/702/858` | `git checkout`: 49 passed |
| b | id changed to `fmr-999` | same 7 failed; `pnpm guard`: `fixture id fmr-999 at $.areas[0].id lacks a sample ZIP prefix` | 49 passed |
| c | generator ids `fmr-${i}`, fixture regenerated | same 7 failed; `pnpm guard`: ids `fmr-0`, `fmr-1`, `fmr-2` lack a sample ZIP prefix | both files checked out; `--check` 7 files, 49 passed, `pnpm guard` passed |

Observation: variants (a) to (c) also turn red because `fmr.json yields no guard problems` runs the guard over the real file; the six "planted ... is flagged" rows fail because the base file is already flagged, not because each plant was missed individually. The guard rejection itself is shown by the `pnpm guard` messages.

## Deviations from Plan

**1. Test type extended.** `gen-fixtures.test.ts` typed `data` without `metros.json`, `meta.json`, `fmr.json`; added those three types and a local `SAMPLE_ZIP3` list.

Otherwise executed as written; `fixture-fetch.ts` untouched.

## Auth gates

None.

## Known Stubs

None.

## Threat Flags

None.

## Not verified

- The `test-lanes` repo-sweep timing margin (above).
- Sample figures are not yet rendered anywhere (UI plans 26-07 and later).

## Self-Check: PASSED

- Files exist; commits `e69858bf` and `085b0284` exist; `git status` shows only `.planning/config.json`.
