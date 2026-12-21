# Phase 28: Investor Depth - Context

**Gathered:** 2026-12-21
**Status:** Ready for planning

<domain>
## Phase Boundary

Two additions to the Investor portal, both read-only views over data the app already holds:

1. A rate-by-rent sensitivity grid on the deal analyzer for a saved deal, one metric at a time (INV-15, INV-16).
2. A printable, dated portfolio summary with totals and the not-advice disclaimer (INV-17, INV-18).

No new maths, no schema change, no AI text, no new dependency, no RentCast calls.

</domain>

<decisions>
## Implementation Decisions

### Grid range and steps

- **D-01:** The grid is 9 by 9: nine interest rates by nine rents, with the saved deal in the centre.
- **D-02:** Steps are 0.5 percentage point for rate and 5% of the saved rent for rent. The full grid covers rate plus or minus 2 points and rent plus or minus 20%. Both are whole multiples of the existing slider steps (0.25 point, 1%) and stay inside the slider spans (plus or minus 3 points, plus or minus 20%), so every cell matches a slider position.
- **D-03:** The range is fixed. No presets and no free-text step entry.
- **D-04:** A step that would go out of bounds (for example a rate below 0%) drops its row or column. The grid can then be smaller than 9 by 9 with the saved deal off-centre, and a short note says why.

### Grid on a phone

- **D-05:** At phone width the full table scrolls sideways inside its own labelled, keyboard-reachable region with the rate column pinned. The page itself never scrolls sideways. One layout only: no stacked list and no reduced-column phone variant.
- **D-06:** Rates run down the rows and rents run across the columns.
- **D-07:** Headers show actual values (such as 6.50% and $2,100), not the change. The saved row and column headers also say "saved".

### Cell marks and clicks

- **D-08:** Cells below the line (cash flow below $0, DSCR below 1.0) get a neutral flag: a small icon plus plain text such as "below $0". Never colour alone, and never judgment words ("bad", "risky", "weak"). The thresholds are the analyzer's own.
- **D-09:** The metric picker offers monthly cash flow, cash-on-cash and DSCR, with monthly cash flow first. Cap rate is left out because it does not change with the interest rate.
- **D-10:** The grid is a plain static table. Clicking a cell does nothing, no cell is focusable, and there is no `role="grid"`.
- **D-11:** The saved-deal cell has a visible outline and the word "Saved" in it.

### Portfolio summary contents

- **D-12:** One line per property: address, units, monthly rent, monthly costs, cash flow, loan balance and equity, from the figures the portfolio page already works out. No per-unit rows.
- **D-13:** Sections: the property table, totals, a lease-end list (leases ending within the existing 90-day window) and a "where the figures come from" line saying the numbers are the owner's own entries, with the date each property was last entered.
- **D-14:** A hide-addresses checkbox before printing replaces each address with "Property 1", "Property 2" and so on. Addresses show by default. The setting must not travel in the URL as property data.
- **D-15:** No page cap. The printout is as long as it needs to be: rows never split, the table header repeats on each page, and totals stay together. Test with a 25-property synthetic sample.

### Carried forward (locked earlier, not re-asked)

- The grid is built from the saved deal's inputs, never from slider overrides, and never changes the saved deal. Its baseline cell equals the saved analysis exactly; prove that with a test.
- Real `<table>` with a caption and `scope` on both header axes. No "best" cell, ranking, verdict or forecast wording. State outcomes as arithmetic of the user's own inputs.
- The summary uses the chrome-free `(print)` route pattern and `window.print()`, is `noindex`, carries the disclaimer top and bottom and a generated-on date, and shows a visible "Sample data" banner when printed from sample data.
- No valuation or tax wording ("your estimate of value", as the portfolio page says). All new strings live in a copy module covered by the banned-terms check.
- The grid lazy-loads with the existing what-if island. The 60 KB limit and the 2,048 B headroom are never raised; re-measure `/investor/analyze/` before building.
- Light theme only. Svelte stays at 5.58.0. Synthetic fixtures only.

### Claude's Discretion

- Where the grid sits on the analyzer page relative to the what-if panel.
- Letter versus A4 handling in print CSS.
- Exact wording of flags, the out-of-bounds note, the "Sample data" banner and the figures-source line, within the wording rules above.
- Where the print button and the hide-addresses checkbox live on the portfolio page.
- How the lease-end list names a property when addresses are hidden (it must use the same "Property n" label as the table).

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Requirements and scope

- `.planning/ROADMAP.md` (Phase 28 section) — goal and the four success criteria
- `.planning/REQUIREMENTS.md` — INV-15, INV-16, INV-17, INV-18
- `.planning/PROJECT.md` — Key Decisions, including the Phase 27 budget rule (D-06 of Phase 27)

### Research for this milestone

- `.planning/research/FEATURES.md` sections 1 and 2 — table stakes, differentiators and anti-features for the grid and the summary
- `.planning/research/ARCHITECTURE.md` — H3, the new-file list (`finance/sensitivity-grid.ts`, `SensitivityGrid.svelte`) and the anti-pattern of building the grid from `SensitivityState.overrides`
- `.planning/research/PITFALLS.md` Pitfalls 8, 9 and 10 — table accessibility, print breakage and privacy, advice wording
- `.planning/research/SUMMARY.md` — reconciled findings

### Budget gate

- `.planning/phases/27-gates-and-records-foundation/27-CONTEXT.md` — D-06 budget rule
- `scripts/assert-budget.mjs` — the gate the analyze route must pass
- `docs/RUNBOOK.md` — budget section

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets

- `packages/core/src/finance/sensitivity.ts` — `applySensitivity`, `leverBaselines`, `leverValueAt`, `leverBounds`, `leverAvailability`; rent step is 1% of baseline, rate step is 250 milli-percent
- `packages/core/src/finance/portfolio.ts` — `ownedFigures`, `portfolioTotals`, `leaseEnds`, `LEASE_WINDOW_DAYS`, `stampEntered`
- `apps/web/src/lib/features/investor/analyzer/` — `AnalyzerPage.svelte`, `SensitivityPanel.svelte`, `sensitivity-state.svelte.ts`, `sensitivity-format.ts`, `load-slider.ts`
- `apps/web/src/lib/features/investor/portfolio/` — `portfolio-view.ts`, `TotalsStrip.svelte`, `copy.ts`, `fixtures/sample-portfolio.ts`, `portfolioRepo.ts`
- `apps/web/src/lib/features/investor/memo/` — `MemoPrintout.svelte`, `print-model.ts`: the print-route pattern to copy
- `apps/web/src/routes/(print)/` — chrome-free layout with `print/memo/` and `print/snapshot/`
- `apps/web/tests/e2e/snapshot-print.spec.ts` — template for a print-media e2e

### Established Patterns

- Every route is prerendered with no dynamic params; record ids travel as `?id=` and are read in `onMount`
- Money maths is integer cents; a grid cell must not disagree with the analyzer by a cent
- Marks use icon plus text, never colour alone (deal compare marks)
- New routes must be added to the route registry, the README Routes table and the budget route lists, all pinned by tests
- Copy lives in per-feature copy modules checked by `pnpm banned`

### Integration Points

- `AnalyzerPage.svelte` mounts the grid beside the what-if panel
- A new print route under `(print)/print/` for the portfolio summary, linked from the portfolio page
- `packages/core/src/finance/index.ts` exports the new pure grid function

</code_context>

<specifics>
## Specific Ideas

- The phone layout the owner picked: the table swipes sideways inside its own box with the rate column staying in view.
- The hide-addresses option is for sharing the printout with a lender or partner.

</specifics>

<deferred>
## Deferred Ideas

- Clicking a cell to load its rate and rent into the what-if sliders — considered and declined for this phase (D-10)
- Range presets (Narrow, Standard, Wide) — declined (D-03)
- Grid in the printed memo — needs the memo numeric check extended; not in this phase
- Per-unit rows on the summary — declined (D-12)

</deferred>

---

*Phase: 28-investor-depth*
*Context gathered: 2026-12-21*
