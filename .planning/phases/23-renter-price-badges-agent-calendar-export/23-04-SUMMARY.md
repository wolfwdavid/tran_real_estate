---
phase: 23-renter-price-badges-agent-calendar-export
plan: 04
subsystem: renter-saved-searches
tags: [renter, saved-search, counts, price-drop, delisted, e2e]
requires: ["23-01", "23-03"]
provides:
  - "sinceCountsText(drops, delisted) formatter"
  - "RenterSavedSearch.dropCount and delistedCount via countsSince"
  - "data-since-counts line on SavedSearchRow"
affects: [23-07]
requirements: [RENT-11]
key-files:
  created:
    - apps/web/src/lib/features/shared/data/copy/since-counts.test.ts
  modified:
    - apps/web/src/lib/features/shared/data/copy/provenance.ts
    - apps/web/src/lib/features/shared/listings/SavedSearchRow.svelte
    - apps/web/src/lib/features/renter/saved/SavedSearchesSection.svelte
    - apps/web/src/lib/features/renter/saved/saved-searches.ts
    - apps/web/src/lib/features/renter/saved/saved-searches.test.ts
    - apps/web/tests/e2e/renter-saved.spec.ts
decisions:
  - "One cache peek per search feeds both the new count and the new drop/delisted counts"
  - "A listing in both the cached rows and the shortlist is counted once, in shortlist form"
  - "Shortlisted rows use the newer cached row (peekListingById) only when fetched after the snapshot, same rule as ShortlistCard"
metrics:
  tasks: 3
  completed: 2026-12-10
---

# Phase 23 Plan 04: Saved-search counts Summary

Each renter saved-search row now shows "Since your last visit: N price drops, M shortlisted listings no longer listed" (zero parts omitted, no line when both are zero, none for sample or never-visited searches), computed from cached rows, the saved snapshot and the shortlist only.

phase_base: 42869bb7e257335229c7636a8950ecd03c13c58f

## Tasks

| Task | Name | Commit |
| ---- | ---- | ------ |
| 2 | dropCount and delistedCount in the saved-search service (done first; the row prop depends on it) | 94b271d |
| 1 | sinceCountsText, SavedSearchRow line, section wiring | 73ff70a, 9b04d33 (test typing fix) |
| 3 | e2e cases in renter-saved.spec.ts | 0136f82 |

## Verification

- Unit: saved-searches.test.ts 22 passed; since-counts.test.ts 10 passed; relative-time.test.ts plus since-counts 21 passed. eslint clean, `pnpm banned` passed, svelte-check 0 errors.
- Playwright (root project, after `pnpm build:root`): renter-saved.spec.ts 6 passed (3 existing, 3 new).
- Mutation checks on the service: removing the `matchRental` filter turned "filters" red; removing the "listing is in this snapshot" guard was first NOT caught, so a test ("ignores shortlisted listings that are not in this search snapshot") was added and then turned red under the same mutation.
- Zero RentCast calls: unit test asserts the spend methods are never called and only `peek` is used; e2e asserts the listing-call count is 2 (search plus one scheduled check) and unchanged after reload and after View results.
- The no-longer-listed count IS proven end to end (e2e: a shortlisted live row turned Inactive with a removal date after the visit shows "1 shortlisted listing no longer listed"), no production hook was needed.
- `NewSinceBadge.svelte`, `relative-time.test.ts` and `detailText` are unchanged.

## Deviations from Plan

- Execution order: Task 2 committed before Task 1, because the section wiring reads `RenterSavedSearch.dropCount`.
- `dropCount`/`delistedCount` props on `SavedSearchRow` are optional with default 0 (plan: default 0), so other callers compile.
- Row-render assertions live in `since-counts.test.ts` (no existing SavedSearchRow test file).
- e2e uses the real clock plus offsets (not the fixed 2026-10-15 of the older test), because sample/fixture history is rebased to the real clock and would otherwise count as dated after a fixed past visit day.
- One extra commit (9b04d33) fixes a svelte-check typing error in the new test file.

## Not verified

- 375px/1280px layout of the count line (no screenshots).
- The drop count has no 30-day window (the core `countsSince` only applies the 1% floor and "strictly after the visit day"), so a drop dated after the visit shows in the count even after its row badge has aged out of the 30-day window. This follows plan 01's rules as built.
- Full unit suite and `pnpm verify` were not run (low-memory rule).

## Known Stubs

None.

## Self-Check: PASSED
