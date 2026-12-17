---
phase: 26-hud-fair-market-rent
plan: 11
subsystem: infra
tags: [hud, fmr, ci, verify-chain, docs, data-coverage]
requires:
  - phase: 26-hud-fair-market-rent
    provides: "26-03 generator and --check, 26-04 real FY2027 file and digests"
provides:
  - "fixtures:check chains gen-hud-fmr.mjs --check; one matching CI step in the quality job"
  - "docs/HUD-FMR-REFRESH.md owner runbook with its text-oracle test"
  - "Fair Market Rent benchmark section on the data coverage page"
affects: [26-12, 26-13]
tech-stack:
  added: []
  patterns: ["doc test reads commands and URLs back from the generator it documents"]
key-files:
  created:
    - docs/HUD-FMR-REFRESH.md
    - scripts/hud-fmr-docs.test.ts
  modified:
    - package.json
    - .github/workflows/ci.yml
    - scripts/workflow-gate.test.ts
    - README.md
    - apps/web/src/routes/(marketing)/legal/data-coverage/+page.svelte
    - apps/web/tests/e2e/marketing.spec.ts
key-decisions:
  - "No new package script: the staleness gate is a second command inside fixtures:check, so readme.test.ts and verify-parity stay untouched"
requirements-completed: []
duration: 55min
completed: 2026-12-17
---

# Phase 26 Plan 11: Verify chain, refresh doc and data coverage section Summary

**The build now fails once the committed HUD Fair Market Rent file is a fiscal year stale (via `fixtures:check`, `verify` and a CI step), the yearly refresh is one documented command with the real source digests, and the public data page describes the benchmark without implying HUD endorsement.**

DATA-07, DATA-08 and DATA-09 are intentionally NOT marked complete (owner UAT first).

## Task Commits

1. Task 1, verify-chain group in one commit (`package.json`, `ci.yml`, `workflow-gate.test.ts`, README row): `55ca7bef`
2. Task 2, refresh doc + docs test + data coverage section + marketing assertion: `74e4df9d`
3. Task 3: no source change (evidence below)

## Tests

- `pnpm fixtures:check` prints `Fixtures match generator output (7 files)` and `HUD FMR file OK: FY2027, 2423 areas, 24963 ZIPs`. `pnpm lint:workflows` exit 0.
- `workflow-gate.test.ts` 51 passed (one new test); `readme.test.ts` + `verify-parity.test.ts` 16 passed with no diff to either file; `hud-fmr-docs.test.ts` 7 passed; `runbook.test.ts` green (`docs/RUNBOOK.md` and `LegalPage.svelte` untouched).
- Marketing spec on the root project after a fresh `pnpm build:root`: 63 passed, including the new data-coverage case.
- `pnpm check` 0 errors, `pnpm lint` 0 errors (the one pre-existing `GenerationPanel.svelte` unused-directive warning), `pnpm banned` 496 files, `pnpm ui:guard` 82 files, `pnpm guard` 2490 files.
- Final plain `pnpm test:unit` (the only addition was `--reporter=verbose`): 429 files, 8706 tests, all passed, 337.5 s.

## Doc facts

The input table in `docs/HUD-FMR-REFRESH.md` carries the workbook and both Census sha256 digests and byte sizes from 26-04-SUMMARY.md, and the real output figures: 803,814 bytes raw, about 154 KB gzipped, 2,423 areas, 24,963 ZIPs matched, 8,796 spanning, 32 unresolved, 73.9 percent coverage. The doc states that `--check` verifies the committed file's own integrity and fiscal year only, not against the workbook or Census files, and that the workbook must be a browser download. The digests are in the doc only, never in `fmr.json`.

## Deviations

- **README diff is 74 lines.** Lengthening one Commands row re-aligns Prettier's table columns; only that row's text changed.
- The page section says a missing ZIP "says that no figure is on file" rather than the plan's literal `not on file`, because the real block copy reads "No HUD Fair Market Rent on file for this ZIP." and the "spans two or more HUD areas" line; the page is worded to match what a visitor sees. `LAST_UPDATED` pins and `LegalPage.svelte` were left alone because the page passes no `updated` prop.
- The workflow-gate test reads `package.json` through `import.meta.dirname` like its neighbours (there is no `ROOT` constant in that file).

## Mutation evidence

| Id | Mutation | Red | Green |
|---|---|---|---|
| X1a | `&& node scripts/gen-hud-fmr.mjs --check` removed from `fixtures:check` | `workflow-gate.test.ts`: "quality runs the HUD Fair Market Rent check after install and after the fixture drift step, and fixtures:check chains both" (1 failed, 50 passed) | reverted with `git checkout`; 51 passed |
| X1b | the ci.yml step deleted | the same test (1 failed, 50 passed) | reverted; 51 passed |
| X2 | `--zcta-county` renamed `--zcta-counties` throughout the doc | `hud-fmr-docs.test.ts`: "carries the exact generate command with its four flags and the check command" and "every --flag the doc mentions exists in the generator source" (2 failed, 5 passed) | reverted; 7 passed |
| Gate on the real file | `node scripts/gen-hud-fmr.mjs --check --now 2027-11-30T00:00:00Z` | exit 1: `FY2027 data is stale: refresh it (docs/HUD-FMR-REFRESH.md)` | `--now 2027-11-29T00:00:00Z` exit 0 with `FY2028 is in effect and the file is FY2027; refresh before 2027-11-30, when this check starts failing`; no `--now` exit 0 |

After the reverts `git diff` on `package.json`, `ci.yml` and the doc was empty.

## Known Stubs

None.

## Threat Flags

None. The doc and page carry public URLs only; no token, no new host, no new route.

## Self-Check: PASSED
