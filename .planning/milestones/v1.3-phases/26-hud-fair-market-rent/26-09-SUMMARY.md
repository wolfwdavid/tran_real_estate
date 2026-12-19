---
phase: 26-hud-fair-market-rent
plan: 09
subsystem: ui
tags: [hud, fmr, renter, fair-rent]
requires:
  - phase: 26-hud-fair-market-rent
    provides: "26-08 FmrBenchmark"
provides:
  - "FmrBenchmark placed as the last child of the renter fair-rent card"
  - "fmrLoad prop on FairRentCheck, stubbed by the harness"
affects: [26-12]
tech-stack:
  added: []
  patterns: ["optional loader prop forwarded so tests never reach the network"]
key-files:
  modified:
    - apps/web/src/lib/features/renter/fair-rent/FairRentCheck.svelte
    - apps/web/src/lib/features/renter/fair-rent/testing/FairRentHarness.svelte
    - apps/web/src/lib/features/renter/fair-rent/FairRentCheck.browser.test.ts
key-decisions:
  - "The block is a direct child of the card grid after the estimate wrapper, with no wrapper div; it owns its rule via class"
requirements-completed: []
duration: 30min
completed: 2026-12-17
---

# Phase 26 Plan 09: Renter card placement Summary

**The renter fair-rent card now ends with the caveated HUD Fair Market Rent block (0 calls, no key needed), as a sibling after both tiers, with the harness stubbing its loader.**

DATA-06 is intentionally NOT marked complete (owner UAT first).

## Task Commits

1. Task 1, component + harness + browser test in one commit: `b9019c75`
2. Task 2: no source change (evidence below)

## Tests

- `FairRentCheck.browser.test.ts`: 9 passed (4 pre-existing cases unchanged and green, 5 new cases counting the 2-row `test.each`). `fair-rent-ui.test.ts`: 19 passed.
- New cases: real ZIP block with 0 spends and tiers untouched, axe clean; last-child sibling of the tiers with the estimate on screen and the no-comparison regex scoped to `[data-fmr]` only; no judgment word with the note closed and open; null bedrooms (no block) and 5 bedrooms (over line) never call `fmrLoad`; sample-mode card with a sample ZIP shows the Sample chip inside the block, `findUnbadgedSampleCards` empty, loader not called.
- `pnpm check` 0/0, eslint clean on the folder, `pnpm banned` 496 files, `pnpm ui:guard` passed, test-lanes 19/19.

## Deviations

- The existing card's ZIP is 74201 (a sample-prefix ZIP), so in live mode the existing tests now also render the block in its `unknown` state; they stay green and axe-clean. New real-ZIP cases use a copy of the row with ZIP 74101.
- The ZIP median sentence in a 74101 row names 74101, so the new assertion uses that ZIP.

## Mutation evidence (card level, M11 and sibling rule)

| Mutation | Red |
|---|---|
| `12% above the estimate` inside the block | 2 red: "the block is a last-child sibling of the tiers, never inside one, with the estimate on screen" and "the card text has no judgment word with the note closed and open" |
| Block moved inside the estimate tier's wrapper | 1 red: "the block is a last-child sibling of the tiers ..." |
| Harness no longer forwards `fmrLoad` | 3 red: "a real ZIP shows the block with 0 spends ...", the sibling case and the judgment case (the default loader cannot fetch under the no-network ban, so the block reads unknown) |

All reverted with `git checkout --`; final run 9 passed, `git status` clean apart from the untouched `.planning/config.json`.

## Full unit run

One plain `pnpm test:unit`: 426 of 427 files and 8,670 of 8,671 tests passed. The single failure was `scripts/test-lanes.test.ts` "repo sweep: every rule reports nothing" timing out at its 5,000 ms limit under full-suite load (7,055 ms). Rerun alone it passes (19/19, about 4 s). It is the same sweep reported before this phase; the 804 KB `fmr.json` is never read by it (`fileKind` is null for that path), so this plan did not cause it and nothing was changed. `pnpm lint` exit 0 with the one pre-existing GenerationPanel.svelte warning.
