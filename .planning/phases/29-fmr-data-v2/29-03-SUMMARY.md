---
phase: 29-fmr-data-v2
plan: 03
subsystem: core
tags: [hud-fmr, lookup, pure-functions]
requires: [29-01, 29-02]
provides:
  - lookupSmallArea (four states), needsSafmr, historyRows
  - SafmrData, HistoryData, HistoryRow, SmallAreaLookup types; FmrData.noSmall
affects: [29-04]
key-files:
  modified:
    - packages/core/src/markets/fmr.ts
    - packages/core/src/markets/fmr.test.ts
key-decisions:
  - "A safmr whose fiscalYear differs from fmr's is ignored entirely (spans included), so the answer falls to metro-fmr-only or not-on-file"
  - "With fmr null, safmr is accepted (no year to compare) and metro is null"
  - "A safmr rent that fails the isRent guard falls through to the metro answer rather than showing a figure"
requirements-completed: []
duration: 10min
completed: 2026-12-24
---

# Phase 29 Plan 03: Core lookups Summary

Pure core functions for the v2 data: HUD's ZIP table decides the state (spans, safmr, metro-fmr-only, not-on-file), needsSafmr skips the fetch for noSmall areas, and historyRows turns zero tuples into gaps. lookupFmr and all existing exports are unchanged.

## Task

| Task | Commit | Result |
| ---- | ------ | ------ |
| 1. Types, lookupSmallArea, needsSafmr, historyRows | 7c8a02aa | 107 core tests pass (was 78 before; new ones cover each state, year mismatch, null metro, gaps) |

## Interfaces for plan 04

- `lookupSmallArea(fmr: FmrData | null, safmr: SafmrData | null, zip: string, column: FmrColumn): SmallAreaLookup`
- `needsSafmr(fmr: FmrData | null, zip: string): boolean`
- `historyRows(history: HistoryData | null, areaCode: string): { fiscalYear: number; rent: readonly number[] | null }[]`
- `SafmrData { fiscalYear; zips: Record<zip, rowIndex>; rents: number[] (5 absolute per row, at row*5); multi: string[] of ZIPs }`. This is the shape of `decodeSafmr` output with zips turned into a record.
- `HistoryData { fiscalYear; years; codes; rents }`, rents absolute, area `a` year `y` at `(a * years.length + y) * 5` (same layout the generator writes).
- `FmrData.noSmall?: readonly number[]` is an index list into `areas`; the loader must pass the absolute list through.

## Verification

- `pnpm vitest run packages/core/src/markets/fmr.test.ts`: 1 file, 107 tests passed.
- Prettier, ESLint and `tsc --noEmit` in packages/core clean; no DOM/clock tokens in fmr.ts; the pre-existing "no user-facing label" test still passes.
- Web tests, `--check` and `fixtures:check` not run (out of scope for this plan).

## Deviations from Plan

None.

## Known Stubs

None.

## Threat Flags

None. T-29-11 and T-29-12 are mitigated and tested.

## Self-Check: PASSED

Commit 7c8a02aa exists; both files committed.
