---
phase: 30-fmr-consumers
plan: 05
subsystem: studio
tags: [snapshot, hud-fmr, report, print, tdd]
requires:
  - phase: 30-fmr-consumers
    provides: SnapshotFmr type, hudFmr section key, fmrViolations (30-04)
provides:
  - seventh "HUD Fair Market Rent" section toggle in the snapshot builder
  - SnapshotFmrBlock report section for all five kinds (screen and print)
  - SNAPSHOT_FMR_* copy, storage-free fmrPrinted guard, HUD clause in Data sources
  - sample snapshot with an invented sample fmr block
affects: [30-06]
tech-stack:
  added: []
  patterns: [storage-free shape guard kept honest by a drift test against the storage guard]
key-files:
  created:
    - apps/web/src/lib/features/studio/snapshot/SnapshotFmrBlock.svelte
  modified:
    - apps/web/src/lib/features/studio/snapshot/SnapshotSectionToggles.svelte
    - apps/web/src/lib/features/studio/snapshot/report-copy.ts
    - apps/web/src/lib/features/studio/snapshot/SnapshotReport.svelte
    - apps/web/src/lib/features/studio/fixtures/sample-snapshot.ts
    - apps/web/src/lib/features/studio/snapshot/snapshot-components.test.ts
    - apps/web/src/lib/features/studio/snapshot/snapshot-report.test.ts
    - apps/web/src/lib/features/studio/snapshot/save-gate.test.ts
key-decisions:
  - "Caveat reads 'not a comparative market analysis or a professional valuation' (the banned-terms gate bans 'appraisal' with no allowlist)"
  - "SnapshotFmrBlock owns its own minimal table markup rather than sharing the report's local snippet (one copy per component; no brand-fill on the header row)"
  - "No save-gate.ts or parseChoices change: old drafts already restore without hudFmr"
requirements-completed: []
duration: 25min
completed: 2026-12-26
---

# Phase 30 Plan 05: HUD block in the Market Snapshot report Summary

The builder gains a seventh "HUD Fair Market Rent" row (ticked by default, counts as a data section) and the report prints an attributed HUD block from the frozen record after the days-on-market table, with zero fetches.

## Tasks

| Task | Commit | Result |
|------|--------|--------|
| 1. Toggle row, copy, fixture | 43681d28 | `hudFmr` row, `SNAPSHOT_FMR_*` strings, `fmrPrinted`, HUD Data sources clause (real figure only), sample fmr block, drift test vs `fmrViolations` |
| 2. Block component and wiring | b59b4b5c | `SnapshotFmrBlock.svelte` (safmr / metro / spans / not-on-file / unavailable), guard `on.has('hudFmr') && fmr` in `SnapshotReport.svelte`, report tests |

## Verification

- `vitest run src/lib/features/studio --maxWorkers=2` : 222 passed (after Task 2). Snapshot folder alone after Task 1: 115 passed.
- `boundaries.test.ts` (serial config): 7 passed.
- `pnpm banned` passed (513 files); `pnpm ui:guard` passed (82 files); `pnpm check` 0 errors, 0 warnings (web 3374 files); eslint and prettier clean on `features/studio`.
- Proofs: a record with no `fmr` (hudFmr ticked or not), an unticked block, a malformed `fmr` (rents length 3, kind 'zzz', unknown key, non-object) all render byte-identical to the report without the block; block text matches none of `CMA|trend|forecast|eligib|fair rent|market value`; `SnapshotFmrBlock.svelte` has no `#lib/data` import.

## Deviations from Plan

**1. [Rule 1 - Bug] "appraisal" is banned by `pnpm banned`**
- **Found during:** Task 1 verification
- **Issue:** the UI-SPEC caveat ends "or an appraisal"; the gate bans the word everywhere and has no allowlist.
- **Fix:** caveat now says "or a professional valuation", the same wording as the existing `SHORT_LABEL`. Meaning unchanged; "comparative market analysis" stays. The plan's literal grep for "comparative market analysis or an appraisal" therefore finds 0; the test asserts the new phrase.
- **Commit:** 43681d28

**2. [Choice] Table markup**: duplicated minimally in `SnapshotFmrBlock.svelte` (the snippet is local to `SnapshotReport`). The brand-accent header fill is not applied to this table (it is a scoped style of the report).

**3. `FY` label**: the UI-SPEC writes `{fy}`; the strings use `FY2027`, matching `fyLabel` in `shared/fmr/copy.ts`.

## Not run / deferred

- No axe or e2e print checks (the plan names none; plan 06 owns them). No component-test axe was run here, so the `target-size` Tailwind caveat does not arise.
- Core quirk noted in 30-04 (spanZips-only ZIPs read as not-on-file) is unchanged.

## Known Stubs

None. The sample fmr block is intentionally invented figures (`source: 'sample'`).

## Self-Check: PASSED

SnapshotFmrBlock.svelte exists; commits 43681d28 and b59b4b5c are in `git log`.
