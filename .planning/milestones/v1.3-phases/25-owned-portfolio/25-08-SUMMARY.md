---
phase: 25-owned-portfolio
plan: 08
subsystem: investor-portfolio
tags: [portfolio, deals, nav, overview, route-registries]
requires: [25-03, 25-07]
provides: [Mark as owned link, Owned tag, Portfolio nav entry, fourth overview card, useModeSource]
affects: [apps/web/src/lib/features/investor, apps/web/tests/e2e, scripts/assert-csp.mjs]
key-files:
  created:
    - apps/web/src/lib/features/investor/deals/DealCard.ssr.test.ts
  modified:
    - apps/web/src/lib/features/investor/deals/DealCard.svelte
    - apps/web/src/lib/features/investor/deals/DealsList.svelte
    - apps/web/src/routes/(app)/investor/deals/+page.svelte
    - apps/web/src/lib/features/investor/nav.ts
    - apps/web/src/lib/features/investor/overview/overview-counts.ts
    - apps/web/src/lib/features/investor/overview/overview-counts.test.ts
    - apps/web/src/lib/features/investor/overview/InvestorOverview.svelte
    - apps/web/src/routes/(app)/investor/+page.svelte
    - apps/web/tests/e2e/routes.ts
    - apps/web/tests/e2e/investor/routes.spec.ts
    - apps/web/tests/e2e/investor/overview.spec.ts
    - scripts/assert-csp.mjs
    - scripts/assert-csp.test.ts
    - apps/web/src/lib/features/investor/data/investor-port.ts
    - apps/web/src/lib/features/investor/portfolio/PortfolioPage.svelte
    - apps/web/src/lib/features/investor/portfolio/fixtures/sample-portfolio.test.ts
metrics:
  completed: 2026-12-16
  tasks: 2
---

# Phase 25 Plan 08: Deals link, nav, overview and registries Summary

Saved deals now offer "Mark as owned" and show a derived "Owned" tag; Portfolio is in the investor sub-nav after Deals; the overview has a fourth "Owned properties" card; every route registry that pins a list or count was updated in the same plan.

## Commits

- fc7a707e feat(25-08): add Mark as owned link and Owned tag to saved deals (task 1)
- 3e99ff50 feat(25-08): link portfolio from nav and overview, register the route (task 2)

## What was built

- `DealCard` takes `owned` (default false). Not owned: outline link `Mark as owned` to `investor/portfolio/?from=<encoded id>` (`data-mark-owned`, sr-only deal name). Owned: positive `Owned` badge with `CircleCheck` (`data-owned-tag`, text visible) and a ghost `Marked as owned` link with no query. Open, Memo, Delete and the delete confirm are unchanged. Strings come from `portfolio/copy.ts`.
- `DealsList` takes `ownedIds`; the deals route passes `ownedDealIds(portfolioLive().current ?? [])`. The tag is derived from live portfolio rows only, so removing a property clears it and Undo restores it. The deals table is untouched.
- `INVESTOR_NAV`: Portfolio after Deals. `overviewCounts` gains `owned` (via `OverviewSources.listPortfolio`, live rows only) and `overviewLines` gains `owned` ('None owned yet', '1 owned', 'N owned'). The overview page loads `portfolioRepo.ts` in its dynamic import list. `InvestorOverview` has a fourth card (`portfolio`, `Building2`, 'Open portfolio') and `md:grid-cols-2 lg:grid-cols-4`.
- Registries: `INVESTOR_ROUTES`, `routes.spec.ts` contract and nav link list, `overview.spec.ts` (four cards, owned count, tab order, card click), `assert-csp.mjs` EXPECTED_PAGES and its pinned list and length (51 to 52).

## Verification

- `DealCard.ssr.test.ts`: cases 'not owned shows Mark as owned' and 'owned shows Owned tag and Marked as owned' (also assert Delete still present). Deals folder: 3 files, 33 tests pass.
- `scripts/assert-csp.test.ts` + `apps/web/src/lib/features/investor` + `shared/nav`: 41 files, 757 tests pass. New overview-counts cases: owned line for 0, 1 and 2, and a count that excludes a removed property at 0 calls.
- `pnpm check`: 0 errors, 0 warnings (web 3307 files, extension 1067). `pnpm lint`: 0 errors, 1 pre-existing warning (`GenerationPanel.svelte`). `pnpm banned` (491 files) and `pnpm ui:guard` (82 files) pass.
- Acceptance greps: `md:grid-cols-3` absent from the overview; `investor/portfolio/` appears in routes.ts, routes.spec.ts, assert-csp.mjs, assert-csp.test.ts, nav.ts; 'None owned yet' and '2 owned' asserted.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Data-barrel boundary test failed on plan 25-07 code**
- **Found during:** Task 2 (running the investor folder tests)
- **Issue:** `investor-port.test.ts` ("no other features/investor file has a value import from #lib/data") failed: `PortfolioPage.svelte` imported `getDataRuntime` and `sample-portfolio.test.ts` imported `SAMPLE_METROS` from the barrel. Plan 25-07 only ran the portfolio folder, so it was not seen.
- **Fix:** added `useModeSource()` to `investor-port.ts` (the one sanctioned adapter) and used it in `PortfolioPage`; the sample test imports `#lib/data/fixtures/sample-metros.ts` with the same test-only `eslint-disable no-restricted-imports` precedent as `overview-counts.test.ts`.
- **Files modified:** investor-port.ts, PortfolioPage.svelte, sample-portfolio.test.ts
- **Commit:** 3e99ff50

**2. [Rule 1 - Bug] assert-csp pinned length**
- The pinned `toHaveLength(51)` became 52 with the new page; updated with its comment (the plan named the list but not the length).

## Not verified

- No build, no Playwright (by plan): the e2e spec edits (routes, overview) typecheck but are not executed until plan 25-10. The deals-page Owned tag and the Mark as owned navigation are covered by SSR tests only.
- `nav.test.ts` keeps its own ITEMS copy (not updated; it tests the generic component).
- No full `pnpm test:unit`. INV-10..INV-14 not marked complete.

## Known Stubs

None.

## Self-Check: PASSED

DealCard.ssr.test.ts exists; commits fc7a707e and 3e99ff50 are in `git log`.
