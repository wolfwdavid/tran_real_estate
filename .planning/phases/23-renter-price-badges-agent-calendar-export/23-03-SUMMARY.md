---
phase: 23-renter-price-badges-agent-calendar-export
plan: 03
subsystem: renter-ui
tags: [renter, price-drop, delisted, badges, e2e]
requires: ["23-01"]
provides:
  - "PriceDropBadge and DelistedBadge shared components (data-price-drop, data-delisted)"
  - "Badges mounted on ListingCard (drop only), ShortlistCard and ListingHeader"
affects: [23-04, 23-07]
requirements: [RENT-09, RENT-10]
key-files:
  created:
    - apps/web/src/lib/features/shared/listings/PriceDropBadge.svelte
    - apps/web/src/lib/features/shared/listings/DelistedBadge.svelte
    - apps/web/src/lib/features/shared/listings/price-badges.test.ts
    - apps/web/tests/e2e/renter-badges.spec.ts
  modified:
    - apps/web/src/lib/features/renter/search/ListingCard.svelte
    - apps/web/src/lib/features/renter/search/results-ui.test.ts
    - apps/web/src/lib/features/renter/shortlist/ShortlistCard.svelte
    - apps/web/src/lib/features/renter/listing/ListingHeader.svelte
decisions:
  - "Shared badges take plain props; each renter host derives events and state from rows already in memory (no gateway call, no new effect)"
  - "ShortlistCard reads the newer cached row when present, else the snapshot, and uses that row's provenance for the as-of date"
  - "e2e fixes the page clock at 2026-10-03 for determinism. The stated reason (fixtures anchored at 2026-10-01 would fall outside the 30-day window) was checked afterwards and is wrong: sample history is rebased to the current clock, and the spec passes 5/5 on the real clock with the fixed time removed"
metrics:
  tasks: 3
  completed: 2026-12-10
---

# Phase 23 Plan 03: Renter price badges Summary

"Price dropped" and "No longer listed" badges rendered from the plan 01 core rules, mounted on search cards (drop only), shortlist cards and the listing detail header, with SSR tests and a Playwright spec.

phase_base: 42869bb7e257335229c7636a8950ecd03c13c58f

## Tasks

| Task | Name | Commit |
| ---- | ---- | ------ |
| 1 | PriceDropBadge, DelistedBadge, SSR tests | a93bf7d |
| 2 | Mount on ListingCard, ShortlistCard, ListingHeader | 30a42a0 |
| 3 | renter-badges Playwright spec | 810f06c |

## Verification

- Unit/SSR: price-badges 8, results-ui 13, shared-listings, shortlist-ui (four files, 62 tests green after Task 2 changes); ShortlistCard.browser.test.ts 4 passed.
- eslint on renter and shared/listings clean, `pnpm banned` passed, svelte-check 0 errors.
- Playwright (root project only, after `pnpm build:root`): renter-badges.spec.ts 5 passed.
- No full suite, `pnpm verify` or `pnpm test:e2e` run.

## Deviations from Plan

- ShortlistCard/ListingHeader host SSR cases were not added to results-ui.test.ts (only ListingCard is rendered there); their behavior is covered by the e2e spec, as the plan allows.
- e2e uses `page.clock.setFixedTime` (not in the plan) for determinism. Checked afterwards: sample dates are rebased to the current clock, so the spec also passes 5/5 on the real date without it.
- Whitespace inside the badge detail lines uses a `{SP}` constant so prettier reflow cannot drop spaces (the same trap the existing ListingCard constants guard against).

## Not verified

- 375px and 1280px visual layout of the badges (no screenshots taken).
- axe on the search results page with a badge showing (only detail pages and the shortlist were scanned).
- Live-mode (RentCast) "as of" text in a browser; covered only by SSR tests.

## Known Stubs

None.

## Self-Check: PASSED
