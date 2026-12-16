---
phase: 25-owned-portfolio
plan: 06
subsystem: investor-portfolio
tags: [portfolio, form, dialog, mark-as-owned, units-editor]
requires: [25-03, 25-04, 25-05]
provides: [portfolio-form.ts, UnitRows, PropertyDialog]
affects: [apps/web/src/lib/features/investor/portfolio]
key-files:
  created:
    - apps/web/src/lib/features/investor/portfolio/portfolio-form.ts
    - apps/web/src/lib/features/investor/portfolio/portfolio-form.test.ts
    - apps/web/src/lib/features/investor/portfolio/UnitRows.svelte
    - apps/web/src/lib/features/investor/portfolio/PropertyDialog.svelte
    - apps/web/src/lib/features/investor/portfolio/PropertyDialog.browser.test.ts
metrics:
  completed: 2026-12-16
  tasks: 3
---

# Phase 25 Plan 06: Property form model, units editor and dialog Summary

A pure form model (strings in, validated `PortfolioCreateInput` or per-field errors out, Mark-as-owned prefill from a saved deal, entered-date chip), a units editor, and one add / edit / Mark-as-owned dialog that reuses the analyzer's `ExpenseLines` unchanged and talks to the page only through `onsave` and `onclose`.

## What was built

- `portfolio-form.ts`: `emptyPropertyForm`, `formFromRecord`, `formFromDeal` (returns `{ form, notices }`), `validatePropertyForm(form)` returning `{ errors, expenseErrors, firstInvalid, count, input }`, `enteredChip` (delegates to core `stampEntered`), and `liveAnalysis` (the dialog's live `analyze()` of occupied rent plus the expense lines that parse). `firstInvalid` is the DOM id of the first bad field in document order, so the dialog just calls `getElementById(...).focus()`.
- `UnitRows.svelte`: per-unit fieldset, ids `unit-{id}-label|rent|occupied|lease`, Occupied checkbox row, lease date only when occupied (a vacant unit keeps its date in state until Save, where it is cleared), Remove unit with `aria-label="Remove {label}"` only with 2+ units, Add unit with `aria-disabled` at 50 and the limit note. Enter inside the list is swallowed through a Svelte attachment.
- `PropertyDialog.svelte`: props `open` (bindable), `mode`, `initial`, `notices`, `duplicateName`, `previous`, `today`, `onsave`, `onclose`. Phone: full width and height; from 640px: centred, max 40rem. Sticky footer, `scroll-pb-20`, `onInteractOutside` prevented, Escape / Discard changes close without confirm, form resets from `initial` each time it opens, focus on Property name, validation on blur and Save, failed Save shows the `role="alert"` summary and focuses the first invalid field. The dialog never closes itself after a good save; the page closes it (per 25-07).

## Deviations from Plan

### Orchestrator decision

**UI-SPEC expense total line replaced by the reused component's footer (orchestrator decision).** The 25-04 spike result is REUSE. `ExpenseLines.svelte` always renders its own footer ("Operating expenses: $X a month · $Y a year") and basis note, so the form shows exactly one expenses total and there is no separate `data-expense-total` line. The browser test that the plan aimed at `data-expense-total` is not written against that hook; the footer is the total (covered by the 25-04 spike test that compares the footer to `analyze(ownedInputs(...)).opexMonthly`). `copy.ts` keeps its unused `expenseTotal` builder. The analyzer component was not edited.

### Auto-fixed / smallest deviations

1. **`validatePropertyForm(form)` takes no `today`.** Nothing in validation depends on the date, so the plan's second argument would have been unused. `enteredChip` still takes `today`.
2. **[Rule 3] `liveAnalysis` added to `portfolio-form.ts`** (not in the plan's export list) so the dialog does not carry parsing logic inline; it lives in a file the plan already owns.
3. **Expense-line errors use the analyzer's wording.** `ExpenseLines` only accepts `FieldError` codes and renders `FIELD_ERROR_COPY` itself, so a bad expense amount shows the analyzer text ("Enter a number, like 250000.", "Use a percent from 0 to 100.") rather than the portfolio copy strings. A money line above $100,000,000 maps to the "Enter a number" text (no range code exists in the analyzer union).
4. **No `maxlength` on name, address, unit label or notes inputs.** The spec has "too long" errors; a hard maxlength would make them unreachable.
5. **Mark-as-owned notice has no separate "source line".** The UI-SPEC layout names one, but its copy table has no string for it, so only the duplicate warning, price lines and other-income line render.
6. **Test fixes during Task 3 (no weakening):** the open animation scales the dialog (zoom-in-98), so the 375px test waits for width and height to settle before measuring; the outside-click test uses a real Playwright click on the overlay (a synthetic event dispatch passed even with the guard removed).
7. **`svelte-ignore` removed:** `<ul onkeydown>` raised `a11y_no_noninteractive_element_interactions`; replaced with a `{@attach}` listener.

## Commits

- 99aeb04e feat(25-06): add owned-property form model with deal prefill and validation
- a83a5648 feat(25-06): add units editor and add/edit/mark-as-owned property dialog
- 242edb91 test(25-06): add property dialog browser tests at 375 and 1280 px

## Verification

- `portfolio-form.test.ts`: 28 tests pass (node project). Covers price not copied into value, payment only when above 0 (financed and cash and missing rate), other-income notice, vacancy dropped, every error string, firstInvalid order, vacant clears lease end, entered chip unchanged / changed / cleared / reverted.
- `PropertyDialog.browser.test.ts`: 17 tests pass in real Chromium with app CSS loaded, at 375px (12 units: no horizontal scroll, dialog fills the viewport, Save inside the viewport, a focused bottom field clears the footer) and 1280px (dialog <= 640px wide).
- Mutation proof (each reverted afterwards): removing `onInteractOutside` fails the outside-click test; removing the Enter guard fails the Enter test; removing `sticky bottom-0` fails the 375px test.
- `scripts/test-lanes.test.ts`: 19 pass with no change to `tooling/vitest/lanes.ts` (the new browser test stays in the parallel lane).
- `pnpm check`: 0 errors, 0 warnings (web and extension). `pnpm ui:guard` and `pnpm banned` passed. `pnpm lint`: 0 errors, 1 pre-existing warning (`GenerationPanel.svelte`).
- Acceptance greps: `onInteractOutside` appears once in `PropertyDialog.svelte`; no `portfolioRepo`/`getDb` import in the two Svelte files (the dialog imports only the `PortfolioCreateInput` type from `portfolioRepo`); `vacancy` appears in neither Svelte file outside comments; the `data-*` hooks `data-unit-row`, `data-add-unit`, `data-form-errors`, `data-deal-notice` are present (`data-expense-total` intentionally absent).

## Not verified

- No full `pnpm test:unit`, Playwright or build were run (not required for this plan).
- Axe on the open dialog is not run here (the Playwright sweep in a later plan covers it).
- The dialog is not yet mounted by any page; focus return after close and the `?from=` flow arrive in 25-07.
- INV-10..INV-14 are not marked complete in REQUIREMENTS.md, per instruction.

## Known Stubs

None.

## Self-Check: PASSED

All five created files exist and the three commits above are in `git log`.
