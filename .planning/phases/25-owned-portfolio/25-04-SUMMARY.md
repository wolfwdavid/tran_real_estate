---
phase: 25-owned-portfolio
plan: 04
subsystem: investor-portfolio
tags: [portfolio, copy, totals, lease-ends, spike]
requires: [25-01, 25-03]
provides: [portfolio/copy.ts, TotalsStrip, LeaseEnds, ExpenseLines reuse decision]
affects: [apps/web/src/lib/features/investor/portfolio]
key-files:
  created:
    - apps/web/src/lib/features/investor/portfolio/ExpenseLinesOwned.browser.test.ts
    - apps/web/src/lib/features/investor/portfolio/copy.ts
    - apps/web/src/lib/features/investor/portfolio/copy.test.ts
    - apps/web/src/lib/features/investor/portfolio/TotalsStrip.svelte
    - apps/web/src/lib/features/investor/portfolio/LeaseEnds.svelte
    - apps/web/src/lib/features/investor/portfolio/totals-lease.ssr.test.ts
metrics:
  completed: 2026-12-16
  tasks: 3
---

# Phase 25 Plan 04: Copy, totals strip and lease ends Summary

The ExpenseLines reuse spike (answer: REUSE), a single tested copy module holding every portfolio string, and the two read-only panels (totals strip and lease ends) with SSR tests over the real core math.

## Spike result

REUSE

`ExpenseLines.svelte` can serve the owned-property form unchanged. Evidence is the kept regression test `ExpenseLinesOwned.browser.test.ts` (5 tests, real Chromium, exit 0). `git diff --stat apps/web/src/lib/features/investor/analyzer/` is empty.

1. No vacancy row: with the vacancy line filtered out of the form there are 7 rows and no text containing "vacancy".
2. Footer total: the footer reads `analysis.expensesInclVacancyMonthly`, which equals `opexMonthly` when there is no vacancy line; the test compares the footer text to `usd(analyze(ownedInputs(...)).opexMonthly)` and they match.
3. Static strings that mention starting assumptions, price, purchase, estimate or vacancy: exactly one, the basis note: "Percent lines are starting assumptions. Change any of them to match the property. Tax and insurance stay blank until you enter them, because Tran won't guess them." It is not wrong for owned data (the investor is told to change the percents to match the property; tax and insurance stay blank). No other static string matches. The footer reads "Operating expenses: $X a month · $Y a year".
4. Percent rows are labelled "% of rent" and the per-row text is "= $240 a month" for 8% of $3,000 rent, so the rent passed in is what percent lines use. The dialog helper in 25-UI-SPEC ("Percent lines are worked out on rent from occupied units") covers the wording.
5. Add expense line (focus on the new name input), Remove, and the unit toggle (with its announcement) all work on the bound form.

Exact props for plan 25-06:

- `bind:form` = the form's `ExpenseLineForm[]` seeded from the stored lines (`lineToForm`), vacancy never included.
- `analysis` = `analyze(ownedInputs(parsedMath))`, never null for a parsed form (price 0 is fine for the owned shell).
- `rentCents` = occupied rent in cents (0 when no unit is occupied; percent rows then show "= $0 a month").
- `errors` = the form's `Partial<Record<FieldKey, FieldError>>`; `onvalidate` and `announce` as in the analyzer; `idPrefix` e.g. `"property-expense"`.

Known wart for 25-06 to decide on: `ExpenseLines` always renders its own footer ("Operating expenses: ... a month · ... a year") and the basis note, and neither can be turned off without editing the analyzer file. The UI-SPEC `data-expense-total` line ("Monthly expenses: $868", or a dash while a line has an error) is a second total with different wording. If the duplicate is judged unacceptable, 25-06 should switch to FALLBACK (loop of MoneyInput / PercentInput / UnitToggle with `lineLabel` and `UNIT_LABELS`); the harness in `analyzer/testing/ExpenseLinesHarness.svelte` shows the binding pattern the spike used.

## Commits

- a24b210d test(25-04): add ExpenseLines reuse spike for owned properties
- 8936c4a2 feat(25-04): add portfolio copy module with tone and coverage tests
- 11273610 feat(25-04): add portfolio totals strip and lease ends panels

## Verification

- `ExpenseLinesOwned.browser.test.ts`: 5 pass. `copy.test.ts`: 31 pass. `totals-lease.ssr.test.ts`: 11 pass. Copy and SSR together: 42 pass.
- `pnpm banned`: passed (483 files). `pnpm ui:guard`: passed (82 files). `pnpm check`: 0 errors, 0 warnings (web and extension). `pnpm lint`: 0 errors, 1 pre-existing warning (`GenerationPanel.svelte`).
- `grep -c "market value\|appraisal" copy.ts`: 0. `grep "Equity covers" copy.ts`: present. `grep "{@html\|dark:" portfolio/*.svelte`: empty (the copy test also scans every portfolio `.svelte` file at test time).
- Copy test: all five coverage forms and five day-text forms have named tests; the tone sweep fails if an exported builder has no sample call, so later additions cannot skip it. `checkAdviceLanguage` found nothing in any string, so no constant needed an exemption (the disclaimer is clean).

## Decisions

- The spike reused the analyzer's `ExpenseLinesHarness` instead of adding a new harness file, with the form set to cash, closing 0, repairs 0 so `analyze()` sees the same inputs as `ownedInputs()`.
- `PAGE_LOADING` re-exports `OVERVIEW_LOADING` so the loading text has one source.
- Totals dd small lines are second `dd` elements inside each cell (valid `dl` grouping), so the occupancy cell reads "7 of 8" then "units occupied (88%)".

## Deviations from Plan

- [Process] Task 2 is marked `tdd="true"`; the copy module was written before its test, so there is no separate failing-test commit. The tests assert exact strings from the UI contract and were green on first run.
- [Rule 3] `totals-lease.ssr.test.ts` first failed `pnpm check` (the generic `render` helper typed props as `Record<string, unknown>`); fixed in the same task by typing the helper `P extends object` with a `never` cast at the `render` call. No separate commit.
- Test file names use `.ssr.test.ts` as planned. Spike test keeps the plan's `.browser.test.ts` name and runs in the web browser project.

## Not verified

- No full `pnpm test:unit`, Playwright or build were run (not required for this plan).
- Visual fit at 375px and 1280px for the two panels is class arithmetic from the UI-SPEC only; no browser rendering of `TotalsStrip` or `LeaseEnds` yet (their pages arrive in later plans).
- INV-10..INV-14 are not marked complete in REQUIREMENTS.md, per instruction.

## Self-Check: PASSED
