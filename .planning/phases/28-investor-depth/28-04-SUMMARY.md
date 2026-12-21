---
phase: 28-investor-depth
plan: 04
subsystem: investor-portfolio-summary
tags: [print, summary, hide-addresses, INV-17, INV-18]
requires: ["28-03"]
provides:
  - "buildSummary(properties, today, hide): rows, totals, leaseItems, subtitle, anyDatesEntered from one label map"
  - "summary-copy.ts: every string for /print/portfolio/ under the advice-language sweep"
  - "buildLargeSampleProperties(today, n): synthetic 25-property fixture"
  - "PortfolioSummary.svelte (options box, Properties table, totals, lease list) and LeaseEnds noDatesText prop"
affects: [28-05, 28-06]
key-files:
  created:
    - apps/web/src/lib/features/investor/portfolio/summary-copy.ts
    - apps/web/src/lib/features/investor/portfolio/summary-copy.test.ts
    - apps/web/src/lib/features/investor/portfolio/summary-model.ts
    - apps/web/src/lib/features/investor/portfolio/summary-model.test.ts
    - apps/web/src/lib/features/investor/portfolio/fixtures/large-sample-portfolio.ts
    - apps/web/src/lib/features/investor/portfolio/PortfolioSummary.svelte
    - apps/web/src/lib/features/investor/portfolio/PortfolioSummary.ssr.test.ts
  modified:
    - apps/web/src/lib/features/investor/portfolio/LeaseEnds.svelte
key-decisions:
  - "Rows take numbers straight from buildPortfolioView figures; no new maths"
  - "Row label is the address, falling back to the name; hide replaces both with Property n from one map shared with the lease list"
  - "summary-copy.ts is imported only by the summary model and component, so the portfolio page's initial JS is unaffected"
requirements-completed: [INV-17, INV-18]
completed: 2026-12-21
---

# Phase 28 Plan 04: Summary model, copy, fixture and table Summary

Portfolio summary content is built and unit-proven: a pure model with one label map (hide addresses leaks nothing), a copy module under the advice sweep, a 25-property synthetic fixture, and the table component with the LeaseEnds `noDatesText` prop. The route is not wired yet (plan 05).

## Tasks

| Task | Commit | Notes |
|------|--------|-------|
| 1 copy, model, fixture, tests | c7a2779e | 23 tests green |
| 2 LeaseEnds prop + PortfolioSummary + SSR tests | 88a45b47 | 18 tests green with totals-lease |

## Tests observed

- summary-model + summary-copy: 23 passed. PortfolioSummary.ssr + totals-lease.ssr: 18 passed.
- `pnpm check` 0 errors; `pnpm lint` 0 errors (the one pre-existing GenerationPanel.svelte warning); prettier clean; `pnpm ui:guard` passed; `pnpm banned` passed; `pnpm fixtures:check` passed; real-data guard passed on both commits.
- Greps: no `notes` in summary-model.ts; no `@html` or `style=` in PortfolioSummary.svelte; no valuation/appraisal/worth/market value in summary-copy.ts; "value estimate" appears only in the six allowed UI-SPEC strings.

## Mutation proof

Planted `false ? c.propertyLabel(i + 1) : p.address` in the label map (hide ignored). Red: two model tests failed, `expected [ ...(2) ] to deeply equal [ 'Property 1', 'Property 2' ]` and `expected '{"rows":[{"id":"sample-1","label":"1 ...' not to contain '1 Secret Address sample-1'`. Reverted with `git checkout -- summary-model.ts`; 7/7 green again.

## Deviations from Plan

- **Test 4 of the SSR spec (hide true leaks no name or address in the HTML) is not an SSR test.** The hide flag is local component state with no prop, so SSR cannot set it. The leak guarantee is proven at the model (model Test 3 plus the mutation above); the rendered-DOM check with the checkbox ticked belongs to plan 06's e2e. SSR instead asserts hidden mode is off on first render.
- Model Test 1 compares `totals` with `toEqual` (two separate buildPortfolioView calls cannot share identity), not `toBe`.
- Fixture helpers `unitId` and `expenses` were copied (not exported from sample-portfolio.ts) to leave that file untouched.
- Shadow-removal rule is a Svelte scoped `<style>` with `:global(section)`; it compiles to an unlayered rule, as the plan intends.

## Not verified

- Visual and print layout (page breaks, header repeat, 7-column width at 650-672px) and 320/375px no-sideways-scroll: nothing renders the component in a browser yet; covered by plan 06.
- Announcements through `announce()` and the checkbox in a real browser.
- The portfolio page's initial JS delta: no portfolio-page import changed, so none expected, but `budget:assert` was not re-run in this plan.

## Known Stubs

None.

## Threat Flags

None. T-28-10 mitigated (single label map, mutation-proven), T-28-11 (text interpolation, angle-bracket SSR test, no `@html`), T-28-13 (invented addresses, fixtures:check passed). T-28-12 (no URL or storage) holds by construction (local `$state`); e2e in plan 06.

## Self-Check: PASSED

Files exist; commits c7a2779e and 88a45b47 present.
