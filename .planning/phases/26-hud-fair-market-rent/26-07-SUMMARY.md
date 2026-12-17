---
phase: 26-hud-fair-market-rent
plan: 07
subsystem: copy-gate
tags: [banned-terms, copy, fmr]
requires:
  - phase: 26-hud-fair-market-rent
    provides: "26-06 sample loader; 26-01 core markets/fmr.ts"
provides:
  - "FMR_SCOPE and FMR_BANNED in scripts/lib/banned-terms-rules.mjs, three extra SCOPED_LISTS entries"
  - "apps/web/src/lib/features/shared/fmr/copy.ts: every string of the block"
affects: [26-08, 26-09]
tech-stack:
  added: []
  patterns: ["pinned lists reused by reference over a new scope"]
key-files:
  created:
    - apps/web/src/lib/features/shared/fmr/copy.ts
    - apps/web/src/lib/features/shared/fmr/copy.test.ts
  modified:
    - scripts/lib/banned-terms-rules.mjs
    - scripts/banned-terms.test.ts
key-decisions:
  - "Reuse RENTER_BANNED and INVESTOR_BANNED over FMR_SCOPE by reference instead of widening the pinned RENTER_SCOPES / INVESTOR_SCOPES, which would also apply the renter list to all of features/shared"
requirements-completed: []
duration: 30min
completed: 2026-12-17
---

# Phase 26 Plan 07: Banned-terms scope and block copy Summary

**The FMR folders (block, HUD loaders, core fmr.ts) are scanned under the global, renter, investor and a new "fair rent" list, and every block string lives in one scanned copy.ts.**

DATA-06 and DATA-07 are intentionally NOT marked complete (owner UAT first).

## Task Commits

1. Task 1, rules plus test in one commit: `c926dc27`
2. Task 2, copy.ts and copy.test.ts: `cd5fc4f9`
3. Task 3: no source change (evidence below)

## Decisions

- Mechanism: new `FMR_SCOPE` (block folder, `data/hud/`, core `markets/fmr.ts`), two `SCOPED_LISTS` entries reusing `RENTER_BANNED` and `INVESTOR_BANNED` by reference, one `FMR_BANNED` (`fair rent`, wrap-safe via `words()`), two new SCOPE folders. Pinned lists and scope arrays are untouched (the test pins lengths 11 and 8 and that the block copy path is in neither scope array).
- The core file cannot be a SCOPE folder entry (SCOPE walks folders), so a test runs `findBanned` over it under its path and asserts it holds no string literal with "Fair Market" or "benchmark".
- Existing `lib/data/hud/*.ts` files were already clean under the new scope; no comment needed rewording.
- `FMR_SPANS` keeps "two or more HUD areas" (UI-SPEC A6), not the D-18 "more than one".
- copy.ts imports only the `FmrColumn` type from `@tran/core/markets`; the sample tag stays the existing `CHIP_SAMPLE`.

## Tests

- `scripts/banned-terms.test.ts`: 151 passed (additions only; 24 new cases).
- `copy.test.ts`: 64 passed.
- `pnpm banned`: passed, 494 files (was 493, the new copy.ts).

## Mutation evidence

M24 part 1, planted string appended to copy.ts, `pnpm banned` exit 1 each time, then `git checkout --`:

| Planted | Result |
|---|---|
| "fair rent" | red: `copy.ts:53: banned term "fair rent"` |
| "market value" | red: `banned term "market value"` |
| "appraised" | red: `banned term "appraise"` and `"appraised"` |
| "good deal" | red: `banned term "good deal"` twice (renter and investor lists) |
| "is available" | red: `banned term "is available"` |

M24 part 2, the three `FMR_SCOPE` entries removed from `SCOPED_LISTS`: 5 red in `banned-terms.test.ts`: the three "is scanned under global, renter, investor and FMR lists" cases (copy.ts, load.ts, core fmr.ts), "fair rent is caught across a line wrap", and "CLI non-vacuity: a planted fair rent in the fmr folders fails". Reverted: 151 green, `pnpm banned` green, `git diff` empty.

## Deviations from Plan

None. Prettier reflowed `FMR_SPANS` onto two lines (no content change).

## test-lanes sweep timeout (extra job)

Measured, not changed. `fileKind('apps/web/static/data/hud-fmr/fmr.json')` is `null`: the sweep only does an `existsSync` per path and reads text only for the 613 of 2,476 listed files whose kind is non-null, so the 804 KB data file is never read. Listing plus existence checks cost about 390 ms in total. The sweep test alone takes about 4.3 s (parsing 613 files with the TypeScript parser dominates; 3.95 s earlier, growth is from new test files, not the data file). No code change and no commit; the timeout is not raised.
