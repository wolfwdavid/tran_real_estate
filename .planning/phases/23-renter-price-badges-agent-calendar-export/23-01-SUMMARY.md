---
phase: 23-renter-price-badges-agent-calendar-export
plan: 01
subsystem: renter-core
tags: [renter, price-drop, delisted-evidence, pure-core, mutation-proof]
requires: []
provides:
  - "@tran/core/renter/price-badge: priceDrop, latestEpisodeDrop, delistedEvidence, priceBadgeState, countsSince, showAsOf, DROP_FLOOR_PCT, DROP_WINDOW_DAYS, ASOF_ON_SAMPLE_ROWS"
affects: [23-02, 23-03, 23-04, 23-07]
requirements: [RENT-09, RENT-10, RENT-11]
key-files:
  created:
    - packages/core/src/renter/price-badge.ts
    - packages/core/src/renter/price-badge.test.ts
  modified: []
decisions:
  - "Drop floor is the integer test amount*100 >= from*1 (inclusive 1%), window is 0..30 days inclusive via utcDayDiff"
  - "Episode starts after the last relisted event; a delisted event inside the episode removes the drop (D-26)"
  - "price-badge is not added to renter/index.ts barrel (reaches budget-gated pages)"
metrics:
  tasks: 2
  tests: 26
  completed: 2026-12-10
---

# Phase 23 Plan 01: Price badge core rules Summary

Pure, clock-free module deciding "Price dropped" (1% floor, 30-day window, current episode only), "No longer listed" evidence (stored status, removedDate or delisted event only) and since-last-visit counts (strictly after the visit day).

phase_base: 42869bb7e257335229c7636a8950ecd03c13c58f

## Tasks

| Task | Name | Commit |
| ---- | ---- | ------ |
| 1 | price-badge.ts rules and table-driven tests (26 tests) | 61573ab |
| 2 | Mutation proof of five guards (no file change, evidence below) | none (file restored byte-identical) |

## Mutation proofs

Each edit was applied alone, the single test file run, then the edit reverted (`git checkout` of the committed file); final run 26/26 green and `git status` shows no change to price-badge.ts.

| Guard | Edit | Red test |
| ----- | ---- | -------- |
| 1% floor inclusive | `amount * 100 >= from` to `>` | priceDrop > shows a drop of exactly 1% |
| 30-day window | `<= DROP_WINDOW_DAYS` to `<= DROP_WINDOW_DAYS + 1` | priceDrop > excludes day 31 |
| future date | removed `days >= 0` | priceDrop > hides a future-dated drop |
| delisted episode | removed the delisted-in-episode early return | priceDrop > returns null for a delisted episode |
| strictly after visit day | `drop.on > visitDay` to `>=` | countsSince > counts only events strictly after the visit day |

All five went red on the first run; no extra tests were needed.

## Deviations from Plan

- Task 2 produced no commit: the plan's mutations are restored edits to an already-committed file, so there is nothing to stage. Evidence is recorded here.
- The mutations were reverted with `git checkout -- price-badge.ts` (the file was committed by then, so the plan's "by hand" caveat did not apply).

## Verification

- `pnpm exec vitest run packages/core/src/renter/price-badge.test.ts --maxWorkers=2`: 26 passed.
- eslint on both files exits 0. No full suite run (low-memory machine).
- format.ts, dates.ts, history.ts untouched; price-badge absent from renter/index.ts.

## Known Stubs

None.

## Self-Check: PASSED
