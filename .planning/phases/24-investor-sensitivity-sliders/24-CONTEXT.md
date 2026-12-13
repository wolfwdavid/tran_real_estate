# Phase 24: Investor Sensitivity Sliders - Context

**Gathered:** 2026-12-11
**Status:** Ready for planning

<domain>
## Phase Boundary

On the deal analyzer (`/investor/analyze/`), an investor moves rent, interest rate and vacancy sliders (each with a number box) and sees the saved deal's results beside the "what if" results, with differences and break-even points. The saved deal, autosave, memo and print stay on the baseline until the investor presses "Apply to deal". Covers INV-07, INV-08 and INV-09. No schema change, no new route, no new dependency.

Out of scope: sliders for price or expenses, a two-way grid (rate x rent), saving or naming scenarios, sliders on compare, deal cards, memo or print.

</domain>

<decisions>
## Implementation Decisions

### Slider ranges and inputs
- **D-01:** The number box beside each slider shows the actual adjusted value (for example $1,950 rent, 6.75% rate, 7% vacancy). The change from baseline (for example +5%) sits beside it as a small label.
- **D-02:** Rent slider: plus or minus 20% of the baseline rent, in 1% steps.
- **D-03:** Rate slider: plus or minus 3 percentage points around the baseline rate, in 0.25-point steps.
- **D-04:** Vacancy slider: plus or minus 10 percentage points around the deal's own vacancy, in 1-point steps, never below 0%.
- **D-05:** A typed value inside the range is used exactly (to the cent, or 0.01 of a point) and the slider thumb sits at the nearest position. A typed value outside the range is pulled back to the limit with a short note.

### Comparison layout
- **D-06:** Four rows get saved vs what-if figures with the difference: monthly cash flow, cap rate, cash-on-cash return and DSCR (the same four as the deal cards).
- **D-07:** The panel is its own section directly under the existing results panel. The existing results panel keeps showing the saved deal only.
- **D-08:** The panel starts collapsed behind a one-line row (shape: "Test rent, rate and vacancy") and opens on tap, at every width.
- **D-09:** Columns are headed "Saved deal" and "What if", with one line of note (shape: "These figures are not saved. Press Apply to deal to keep them."). Differences carry a sign and words, never colour alone.

### Apply to deal
- **D-10:** "Apply to deal" writes the what-if values into the deal form at once, with no confirm dialog. A toast offers Undo for a few seconds. The normal autosave then runs as it does for any form edit.
- **D-11:** One "Apply to deal" button applies every moved lever together, so the deal ends up equal to the What if column. No per-slider apply.
- **D-12:** If the investor edits rent, rate or vacancy in the deal form while sliders are moved, that one slider returns to the new baseline. Edits to any other field keep the what-if and both columns recalculate.

### Break-even readouts
- **D-13:** Four readouts, exactly INV-09: the rent, the vacancy and the rate at which cash flow is zero, and the rent at which DSCR is 1.0. No lender-threshold readout.
- **D-14:** Break-evens follow the sliders: each one holds the other two levers at their what-if values. With all sliders at centre they describe the saved deal.
- **D-15:** A break-even is shown even when it lies beyond the slider's reach. When there is none, the readout gives a short reason (shapes: "No break-even: cash flow stays positive at any rate up to 25%", "No loan, so no DSCR"). Numbers, not verdicts.

### Carried forward (decided before this discussion)
- **D-16:** Use the installed shadcn slider. The first task measures the `/investor/analyze/` initial-JS budget before and after; fall back to native `<input type="range">` only if headroom is too small (roadmap note, research conflict 1).
- **D-17:** Slider state lives outside `AnalyzerForm`. Dragging never autosaves, never marks a deal unsaved, never reaches memo or print, and makes zero Dexie writes. It resets on load, open deal and form reset, and is not stored between visits.
- **D-18:** No new analyzer math: a pure `applySensitivity` produces `DealInputs` and the unchanged `analyze()` runs twice. Integer cents and basis points throughout; sliders at centre equal the saved result exactly on the nine reference deals; the reset guard is mutation-tested.
- **D-19:** The rate slider is disabled on a cash deal or blank rate, and the vacancy slider is disabled when the deal has no vacancy line, each with a short reason.
- **D-20:** Copy stays within project rules: no advice or verdict wording, Fair Housing banned-terms gate passes, light theme only.

### Settled after research (2026-12-13)
- **D-21:** Undo is an inline line under the Apply button (shape: "Applied to deal. Undo") that stays until the next form edit, copying the pattern of `features/agent/ui/UndoStatus.svelte`. This replaces the toast in D-10: no toast component is installed and the phase adds no dependency. Owner-approved.
- **D-22:** The break-even list keeps all four INV-09 readouts and adds one factual line (shape: "DSCR is 1.0 at the same rent where cash flow is zero."), because the two rents are always equal when a loan exists. Owner-approved.
- **D-23:** [informational] `/investor/analyze/` is not one of the routes gated at 60 KB (measured 230.7 KB gz initial JS). D-16 still holds: use the shadcn slider, load it lazily when the panel first opens, and record before and after figures.
- **D-24:** [informational] Research defaults taken, not separately confirmed by the owner: the rent break-even is shown rounded up to whole dollars; a typed rate keeps three decimals as the deal form does; the rate slider is also disabled when the loan balance is $0; a vacancy line entered in dollars disables the vacancy slider (it is not converted to a percent).

### Claude's Discretion
- How D-05's exact typed values are represented internally alongside D-18's integer-step rule (the research sketch stores whole-percent rent offsets; typed cents need a finer unit).
- Upper bound for the rate break-even search (25% in the D-15 example) and the solver method (closed form or bisection).
- Exact wording of labels, notes, toast and disabled reasons; `aria-valuetext` and screen-reader announcements on settle; Undo duration.
- Whether the panel is available on the sample deal (default: yes, same behaviour).

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Requirements and roadmap
- `.planning/ROADMAP.md` § Phase 24 — goal, four success criteria, the budget-measurement note
- `.planning/REQUIREMENTS.md` — INV-07, INV-08, INV-09

### Milestone research
- `.planning/research/SUMMARY.md` — slider summary, pitfall 2 (drift and write storms), conflict 1 (shadcn vs native range)
- `.planning/research/ARCHITECTURE.md` § 2 "Investor sensitivity sliders" — `applySensitivity` sketch, state placement, reset lesson from the affordability slider
- `.planning/research/FEATURES.md` § 2 — table stakes, break-even notes, accessibility expectations
- `.planning/research/PITFALLS.md` Pitfall 4 — integer-cents drift

### Project rules
- `CLAUDE.md` § Research Reconciliation Overrides — no backend, brand and copy rules, commit rules
- `.planning/phases/23-renter-price-badges-agent-calendar-export/23-UI-SPEC.md` — most recent UI contract, for conventions

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `packages/core/src/finance/analyze.ts` and `types.ts`: pure analyzer; levers already exist as `rentCents`, `financing.annualRatePct` and the `kind: 'vacancy'` expense line.
- `packages/core/src/finance/reference-cases.ts` and `arbitraries.ts`: nine hand-checked deals and fast-check generators for the centre-equals-saved property.
- `apps/web/src/lib/components/ui/slider/slider.svelte`: installed shadcn slider.
- `apps/web/src/lib/features/investor/analyzer/`: `MoneyInput`, `PercentInput`, `NumberInput`, `NumericField` for the paired number boxes; `ResultsPanel.svelte` for result formatting.
- `apps/web/src/lib/features/shared/affordability/AffordabilityCalculator.svelte`: existing slider with settle debounce and the reset bug fixed in `e88d511`.

### Established Patterns
- Decision logic lives in `packages/core` as pure functions; Svelte components only render.
- Page state is in `analyzer-page.svelte.ts`; `form` feeds parse, analyze, autosave and the deal snapshot.
- Toasts use svelte-sonner; token-only classes enforced by `pnpm ui:guard`.

### Integration Points
- `analyzer-page.svelte.ts`: add sensitivity state and the adjusted result beside the baseline.
- `AnalyzerPage.svelte`: mount the new panel under `ResultsPanel`.
- New `packages/core/src/finance/sensitivity.ts` (apply plus break-even solvers) with tests.
- `scripts/assert-budget.mjs` (`pnpm budget:assert`): 60 KB gz initial-JS limit per gated route.

</code_context>

<specifics>
## Specific Ideas

- Example of D-15 given to the owner: "Rent $1,210" shown even though a plus or minus 20% slider stops at $1,480.
- Apply example: rent $1,850 becomes $1,950 in the form, toast with Undo.

</specifics>

<deferred>
## Deferred Ideas

- Editable lender DSCR target (typically 1.20 to 1.25) as a fifth break-even. Offered and declined for this phase; would need its own requirement line.

</deferred>

---

*Phase: 24-investor-sensitivity-sliders*
*Context gathered: 2026-12-11*
