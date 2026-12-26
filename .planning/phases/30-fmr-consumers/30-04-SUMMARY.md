---
phase: 30-fmr-consumers
plan: 04
subsystem: studio
tags: [snapshot, hud-fmr, dexie, privacy-guard, tdd]
requires:
  - phase: 30-fmr-consumers
    provides: smallAreaView in shared/fmr/smallArea.ts (30-01)
provides:
  - SnapshotFmr type, optional fmr on SnapshotRecord, hudFmr as seventh section key
  - fmrViolations shape guard (exported for plan 05's drift test), wired into snapshotViolations
  - pure buildFmrBlock and buildSnapshotRecord support for an optional fmr
affects: [30-05]
tech-stack:
  added: []
  patterns: [optional record key whitelisted in SNAPSHOT_RECORD_KEYS, key-by-key copy before deepFreeze]
key-files:
  created:
    - apps/web/src/lib/features/studio/snapshot/fmr-block.ts
    - apps/web/src/lib/features/studio/snapshot/fmr-block.test.ts
  modified:
    - apps/web/src/lib/storage/studio/types.ts
    - apps/web/src/lib/storage/studio/tables.ts
    - apps/web/src/lib/storage/studio/studio-storage.test.ts
    - apps/web/src/lib/features/studio/snapshot/build-record.ts
    - apps/web/src/lib/features/studio/snapshot/build-record.test.ts
    - apps/web/src/lib/features/studio/snapshot/snapshot-components.test.ts
    - apps/web/src/lib/features/studio/boundaries.test.ts
key-decisions:
  - "fmr is never passed to buildSnapshotMetrics or a prompt builder; a boundaries test scans the studio prompt modules and snapshot-data.ts"
  - "A block never mixes kinds across bedroom columns: if the five columns disagree it is kind unavailable with no figure"
  - "Sample source uses lookupFmr only (kind metro, source sample), never lookupSmallArea with a null file"
requirements-completed: []
duration: 25min
completed: 2026-12-26
---

# Phase 30 Plan 04: Snapshot fmr block Summary

The snapshot record gains one optional frozen `fmr` key, validated by `fmrViolations`, and a pure `buildFmrBlock` fills it from `smallAreaView`; no Dexie version bump, and pre-v1.4 records load unchanged.

## Tasks

| Task | Commit | Result |
|------|--------|--------|
| 1. Types, whitelist, shape guard | 52e0f564 | `SnapshotFmr`, `hudFmr` section key between `domInventory` and `marketNotes`, `'fmr'` in `SNAPSHOT_RECORD_KEYS`, exported `fmrViolations` |
| 2. buildFmrBlock + build-record | aa306c71 | pure builder, `fmr?: SnapshotFmr \| null` arg copied key by key, boundaries scan |
| 2 fix | 193afbf3 | the prompt-scan regex had a literal backspace instead of `\b` (caught by eslint no-control-regex) |

## Verification

- `vitest run src/lib/storage/studio` : 42 passed (task 1).
- `vitest run src/lib/features/studio src/lib/storage/studio --maxWorkers=2` : 15 files, 240 tests passed.
- `boundaries.test.ts` is in the serial lane (excluded from the default project); run with `pnpm exec vitest run --config vitest.serial.config.ts src/lib/features/studio/boundaries.test.ts` in apps/web: 7 passed, including the new prompt-path scan.
- `pnpm banned`: passed (512 files). `pnpm check`: 0 errors, 0 warnings (web 3373 files, extension 1067).
- eslint on the touched studio and storage folders: clean. Prettier: clean.
- Old-record proof: a pre-change record shape (no `fmr`, six section keys) validates, stores through `addSnapshot`, loads back with no `fmr` key, and passes `snapshotRowSchema`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Existing tests pinned the old section/key counts**
- **Found during:** Task 2 full studio run
- **Issue:** `snapshot-components.test.ts` listed five data section keys; `build-record.test.ts` compared a record's keys to all 15 record keys (the key is optional, so a record without fmr has 14).
- **Fix:** added `hudFmr` to the expected data keys; compared against `SNAPSHOT_RECORD_KEYS` minus `fmr` for a record built without a block. `snapshot-components.test.ts` was not in the plan's file list.
- **Commit:** aa306c71

**2. [Rule 1 - Bug] Backspace character in the new boundaries regex**
- **Commit:** 193afbf3

### Notes

- A ZIP listed only in `fmr.spanZips` (not in `safmr.multi`) comes out of core `lookupSmallArea` as not-on-file when the Small Area file is loaded, so the block says `not-on-file` there; `spans` is produced for `safmr.multi` ZIPs. Core behaviour was not changed (out of scope).
- `SnapshotSectionToggles.svelte` still has six `SECTION_ROWS` titles; `hudFmr` has no toggle row or report rendering yet. DATA_SECTION_KEYS now counts `hudFmr` as a data section. UI and report belong to plan 05.

## Deferred Issues

None.

## Known Stubs

None (the block is not yet built at save time or rendered; that wiring is plan 05).

## Self-Check: PASSED

Created files exist, commits 52e0f564, aa306c71 and 193afbf3 are in `git log`.
