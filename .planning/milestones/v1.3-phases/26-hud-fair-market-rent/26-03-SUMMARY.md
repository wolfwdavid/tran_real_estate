---
phase: 26-hud-fair-market-rent
plan: 03
subsystem: scripts
tags: [hud, fmr, cli, staleness-gate, vitest]
requires:
  - phase: 26-hud-fair-market-rent
    provides: "26-02 xlsx reader and pure generator rules"
provides:
  - "scripts/gen-hud-fmr.mjs: generate mode and --check mode, exported main(argv), DEFAULT_OUT, CENSUS_URLS"
  - "scripts/gen-hud-fmr.test.ts: 24 spawned-CLI tests over synthetic inputs (serial lane)"
affects: [26-04, 26-11]
tech-stack:
  added: []
  patterns: ["thin CLI over pure rules, exit codes 0 / 1 (refused or defective) / 2 (usage)", "injected --now so the staleness gate never reads the clock in tests"]
key-files:
  created:
    - scripts/gen-hud-fmr.mjs
    - scripts/gen-hud-fmr.test.ts
  modified:
    - tooling/vitest/lanes.ts
key-decisions:
  - "A just-generated file is judged with now = its effective date (1 October of FY-1), so generation never depends on the wall clock; --check uses the real clock unless --now is given"
  - "The three sha256 digests are printed to stdout only and never written to the file"
  - "Census files with a malformed geoid hard-fail instead of being skipped (a skipped piece could turn a spanning ZIP into a false match)"
  - "No package script added (D-15); the chain edit is plan 26-11"
requirements-completed: []
duration: 55min
completed: 2026-12-17
---

# Phase 26 Plan 03: Generator CLI and staleness gate Summary

**One refresh command and a `--check` exit code for DATA-09, proven end to end on synthetic xlsx and Census tables: refusals write nothing, a stale file exits 1, the grace window exits 0 with a warning.**

DATA-08 and DATA-09 are intentionally NOT marked complete (owner UAT first). No real `fmr.json` was generated or committed (that is plan 26-04).

## Task Commits

1. Task 1, CLI: `7f47e727` (feat)
2. Task 2, test and serial-lane row: `61292746` (test); `4925b9a7` (test, relaxes one assertion so M22 (a) and (b) are genuinely redundant, see below)
3. Task 3, mutation proof: no source change, evidence below

## Test counts

- `scripts/gen-hud-fmr.test.ts`: 24 passing (about 1.5 s alone with `--maxWorkers=2`).
- `scripts/test-lanes.test.ts`: 19 passing; one new row in `SERIAL.scripts` (`gen-hud-fmr.test.ts`). The reason text states the measured 1.5 s alone; I did not measure it under full parallel load before choosing serial (the plan asked for a row), see Not verified.
- Full `pnpm test:unit` (one plain run, no worker override) at the end of the plan: 422 files, 8,483 tests, all passed, 150 s.
- `pnpm check` 0 errors; `pnpm lint` 0 errors (the one pre-existing `GenerationPanel.svelte` warning remains); `package.json` and `pnpm-lock.yaml` untouched; `grep "fetch(" scripts/gen-hud-fmr.mjs` prints nothing; `gen-hud-fmr` appears nowhere in `package.json`.

## Mutation evidence

Each step: edit the named file, `pnpm exec vitest run scripts/gen-hud-fmr.test.ts --maxWorkers=2`, `git checkout -- <file>`. After the last revert `git diff` of the two source files is empty and the run is 24 passed.

| Id | Mutation | Result |
|----|----------|--------|
| M4 | in `--check`, a stale problem no longer fails (exit 0) | RED, 1 failed: `--check > exits 1 when stale from 2027-11-30 (M4)`. GREEN after revert |
| M22 (a) | remove only the `findProblems` call inside `checkFmrFile` | still GREEN, "still caught by the other layer": the `\d{10,}` rule. Probe on a planted 10-digit string: `checkFmrFile` still returns `file holds a run of 10 or more digits (fips?)`. Catching tests: `--check > fails a planted 10-digit fips (M22)` and `generate > refuses a 10-digit run from the workbook before writing (M22)` (both still pass via that layer) |
| M22 (b) | restore (a), remove only the `\d{10,}` rule | still GREEN, "still caught by the other layer": the real-data guard (`findProblems`). Probe returns `fmr.json:1: real-looking US phone (use 555-01xx)`. Same two tests keep passing |
| M22 (c) | remove both layers in `checkFmrFile` and the `findProblems` call in generate | RED, 2 failed: `--check > fails a planted 10-digit fips (M22)`, `generate > refuses a 10-digit run from the workbook before writing (M22)`. GREEN after revert |
| M8 (a) | remove only the sample-prefix checks in `checkFmrFile` (zips and spanZips) | RED, 1 failed: `--check > fails a planted sample-prefix ZIP (M8)`. For a planted file the check layer is itself the only guard; the generate-time skip protects generated output only. Other tests stay green because the generated file never has a sample ZIP |
| M8 (b) | restore (a), remove only the sample-prefix skip in `joinZips` | caught by the other layer: `checkFmrFile` on the generated text returns `zips holds sample-prefix ZIP 74201` (probe), so generation exits 1 and writes nothing. The suite still goes RED, 12 failed, but only because the fixture inputs contain sample ZIPs and every happy-path test expects generation to succeed (`generate > writes a file from synthetic inputs ...`, `--check > a generated file is OK ...`, ...). Without the check layer a sample ZIP would be written (shown by (c)) |
| M8 (c) | remove both (skip in `joinZips`, checks in `checkFmrFile`) | RED, 6 failed: `generate > never lets a sample-prefix ZIP into the output even when the input has them (M8)`, `--check > fails a planted sample-prefix ZIP (M8)`, `generate > zips and spanZips are disjoint, no sample-prefix ZIP, ...`, ... |
| M26 | skip `coverageProblems` in generate | RED, 2 failed: `generate > refuses and writes nothing below the 65 percent floor (M26)`, `generate > refuses and writes nothing when a New England state has no match (M26)`. GREEN after revert |

To make M22 (a) and (b) genuinely redundant (as the plan intends), the planted-fips CLI assertion was relaxed from "both messages" to "either message"; the layer-specific message assertions are already pinned at the rules level in `hud-fmr-rules.test.ts` (plan 02, M25 and M22).

## Deviations from Plan

**1. [Rule 1 - Bug] Literal BOM in source**: the first draft of `gen-hud-fmr.mjs` carried a literal U+FEFF in a regex, which `no-irregular-whitespace` rejected. Replaced by `charCodeAt(0) === 0xfeff`; a test now covers a Census file with a byte order mark. Commit `61292746`.

**2. [Rule 1 - Lint] `any` in the test helper** replaced by a small `Doc` type (same commit).

**3. Own test miscount**: the first test run expected 6 areas; the synthetic data yields 8 (G1, G2 and six town areas). Fixed in the test before committing.

**4. Serial lane reason text** records the lone-run measurement (1.5 s), not a full-load figure, because the plan's "measured under full load" number was not measured separately; it is honest in the text.

Otherwise the plan was executed as written. Usage errors (`parseArgs` strict mode) exit 2, so an unknown flag also exits 2.

## Auth gates

None.

## Known Stubs

None.

## Threat Flags

None.

## Not verified

- The generator has not been run on the real FY2027 workbook with the real Census files (the Census files are fetched in plan 26-04); the real workbook was only parsed through the plan 02 modules in a scratch script (no output written).
- The 1.5 s timing is not a full-load figure.

## Self-Check: PASSED

- `scripts/gen-hud-fmr.mjs` and `scripts/gen-hud-fmr.test.ts` exist; `grep -n "gen-hud-fmr.test.ts" tooling/vitest/lanes.ts` prints one line; `grep -c "performance.now\|Date.now" scripts/gen-hud-fmr.test.ts` is 0.
- Commits `7f47e727` and `61292746` exist; `--check --file does-not-exist.json` exits 1 and no arguments exits 2.
