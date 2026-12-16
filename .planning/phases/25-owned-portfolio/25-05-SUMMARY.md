---
phase: 25-owned-portfolio
plan: 05
subsystem: investor-portfolio
tags: [portfolio, view-model, property-card, ssr]
requires: [25-03, 25-04]
provides: [portfolio-view.ts, PropertyCard, PortfolioView]
affects: [apps/web/src/lib/features/investor/portfolio]
key-files:
  created:
    - apps/web/src/lib/features/investor/portfolio/portfolio-view.ts
    - apps/web/src/lib/features/investor/portfolio/portfolio-view.test.ts
    - apps/web/src/lib/features/investor/portfolio/PropertyCard.svelte
    - apps/web/src/lib/features/investor/portfolio/PortfolioView.svelte
    - apps/web/src/lib/features/investor/portfolio/cards.ssr.test.ts
metrics:
  completed: 2026-12-16
  tasks: 3
---

# Phase 25 Plan 05: Property card and portfolio body Summary

A pure view-model (`buildPortfolioView`) that delegates every figure to core, a property card that lays out its output, and a presentational `PortfolioView` that renders the empty, sample and real states from props alone.

## Commits

- 10e2f90b feat(25-05): add portfolio view-model with card notes and unit rows
- 2950c6e1 feat(25-05): add property card for owned and sample properties
- 9536509c feat(25-05): add presentational portfolio view for empty, sample and real states

## Contract for plan 25-07 (page wiring)

`PortfolioView` props: `properties: ViewProperty[]` (one set only: real or sample, D-23), `sample`, `today`, `onadd`, `onedit(id)`, `onremoving(id)`, `onremove(id): Promise<void>`, `ondeletefailed(id)`, bindable `emptyHeadingEl`. `ViewProperty = PortfolioData & { id; updatedAt? }`; sample properties from `fixtures/sample-portfolio.ts` fit it as is. Card headings are `h3#property-{id}-name` (tabindex -1) for the page's focus handshake. The empty-state "Add property" button carries no `data-add-property` hook, so the page header keeps the only one.

## Verification

- `portfolio-view.test.ts`: 17 pass. `cards.ssr.test.ts`: 16 pass (13 card, 3 body: 'empty state', 'sample state', 'real state'). Whole portfolio folder: 10 files, 120 tests pass.
- `pnpm banned` (486 files), `pnpm ui:guard` (82 files), `pnpm check` (0 errors, 0 warnings, web and extension) pass. `pnpm lint`: 0 errors, 1 pre-existing warning (`GenerationPanel.svelte`).
- Acceptance greps: no `noiMonthly -`/`* 12`/`capRate` math in `portfolio-view.ts`; 0 hits for cash-on-cash in `PropertyCard.svelte`; no "cannot be undone" in card or copy; no `getDataRuntime`/`portfolioRepo` in `PortfolioView.svelte`.

## Decisions

- Unit row text uses the full copy.ts strings ("Occupied · lease ends 30 Jan 2027", "$1,300 listed, earns $0 now") rather than the shortened forms in the plan's behavior list, because the UI-SPEC and copy.ts are verbatim.
- The sample card uses `ProvenanceChip` per the UI-SPEC, so its chip reads "Sample data"; the banner uses the `Sample` badge.
- Occupancy percent on a card comes from `portfolioTotals([property]).occupancyPct` (core), not recomputed in the component.

## Deviations from Plan

- [Interface] `PropertyCard` takes one `view: CardView` prop (property, figures, notes, units, occupancyPct from `buildPortfolioView`) plus optional `now`, instead of `property` and `today`. This keeps a single `ownedFigures` call per card, which the plan allowed ("choose one"). `CardView` and `occupancyPct` were added to `portfolio-view.ts` in the card commit.
- [Process] Tasks are marked `tdd="true"`; each test file was written with its code and committed together, so there are no separate RED commits. Tests assert exact strings and were green on first run, except one assertion fixed in-task: Svelte escapes `<` but not `>` in text, so the notes test expects `roof &lt;b>x&lt;/b> done` (still inert).

## Not verified

- No browser rendering of the card or body; layout classes are copied from the UI-SPEC. No Playwright, build or full `pnpm test:unit` (not required here).
- The Remove dialog's open and confirm flow is not exercised (SSR only renders the closed trigger); it is covered when the page wires it in plan 25-07.
- INV-10..INV-14 not marked complete, per instruction.

## Self-Check: PASSED
