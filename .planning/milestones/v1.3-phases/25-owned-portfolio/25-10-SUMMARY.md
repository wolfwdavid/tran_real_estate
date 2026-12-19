---
phase: 25-owned-portfolio
plan: 10
subsystem: investor-portfolio
tags: [e2e, playwright, a11y, zero-calls, mutation-test, backup]
requires: [25-07, 25-08, 25-09]
provides: [portfolio.spec.ts, portfolio entries in the investor sweep and backup round trip, first real-browser proof of the portfolio]
affects: [apps/web/tests/e2e, apps/web/src/lib/features/investor/portfolio, apps/web/src/lib/features/agent/tasks]
key-files:
  created:
    - apps/web/tests/e2e/investor/portfolio.spec.ts
  modified:
    - apps/web/tests/e2e/investor/sweep.spec.ts
    - apps/web/tests/e2e/backup-roundtrip.spec.ts
    - apps/web/tests/e2e/support/seed-all.ts
    - apps/web/src/lib/features/investor/portfolio/PortfolioPage.svelte
    - apps/web/src/lib/features/investor/portfolio/PropertyDialog.svelte
    - apps/web/src/lib/features/agent/tasks/CalendarExport.svelte
requirements-completed: []
metrics:
  completed: 2026-12-16
  tasks: 3
---

# Phase 25 Plan 10: Portfolio end-to-end proof Summary

The portfolio ran in a real browser for the first time. Sixteen new E2E tests cover add, edit, totals, debt, equity, lease ends, remove with Undo, Mark as owned, the sample rule, zero RentCast calls, a keyboard-only walk, axe and overflow in every page state, and the replace-import warning. The run found two real app bugs, now fixed, and one older layout bug in Phase 23 code that blocked the layout gate. INV-10..INV-14 are deliberately not marked complete (owner UAT first).

## Commits

- 61c46f7d test(25-10): add portfolio e2e for add, edit, totals, undo, mark as owned, zero calls and keyboard
- a744996f test(25-10): add the portfolio route to the investor sweep and backup round trip
- 1e86c89b fix(25-10): restore a removed property from a plain snapshot and focus after the list settles
- fdf12fa3 fix(23): let the calendar download button wrap so it fits 375px with text spacing

## What was built

- `portfolio.spec.ts` (16 tests): empty state with a key (D-23), sample state then real replaces samples, add by hand with three units (one vacant) plus tax, insurance, payment, balance and value (card figures, occupancy line, six totals, coverage line, entered dates, ended-first lease list, edit changes only the figure edited and only its date, using a fixed clock moved from 15 to 20 Dec 2026), remove with confirm then Undo and focus, Mark as owned (prefilled, deal unchanged, `?from=` stripped, no reopen on reload, duplicate warning, second copy saves), Escape and missing-deal paths, Owned tag cleared by removal and restored by Undo, deleting the deal keeps the property (D-16), zero calls in sample and live mode, keyboard-only walk, D-27 replace import, and axe plus overflow at 1280 and 375 px in empty, sample, real (units open), add, error, edit, confirm, Undo, Mark as owned, deals with an Owned card, overview with four cards, and a 12-unit dialog with $1,234,567 in every figure (Save in viewport).
- `sweep.spec.ts`: `investor/portfolio/` is a target in both keyless and mocked sweeps (axe at 1280, CSP, 375 px with text spacing, sample chips, zero calls).
- `backup-roundtrip.spec.ts` and `seed-all.ts`: step 5 opens the portfolio and sees the seeded property (`SEEDED.portfolioName` added).

## Run results (all one project at a time, `--workers=2`, fresh build before each project)

| Run | Passed | Failed |
| --- | --- | --- |
| root: investor + backup-roundtrip + routes-drift + privacy-shared-origin | 112 | 0 |
| root: a11y, layout, csp, seo, routing, third-party | 463 | 0 |
| sub: investor + backup-roundtrip + routes-drift + privacy-shared-origin | 112 | 0 |
| sub: a11y, layout, csp, seo, routing, third-party | 463 | 0 |

First root runs failed, then fixed (see below): portfolio.spec.ts first run 11 passed / 5 failed, second 13 / 3, third 16 / 0. The first full group A run had 2 cold-start 30 s timeouts (`autofill.spec.ts:53`, `analyze.spec.ts:164`, the first tests of the run); both passed in isolation (19/19) and the whole group then passed 112/112 on rerun. The first group B run had 1 failure (agent/today text spacing, below).

Other checks: `pnpm check` 0 errors; `pnpm lint` 0 errors, 1 pre-existing warning (`GenerationPanel.svelte`); portfolio and agent/tasks unit folders 209 pass; `ShortlistCard.browser.test.ts` alone: 5/5 pass (the earlier import failure was a one-off under load, not phase related, nothing changed).

## Mutation 9 (zero calls)

- Mutation: `PortfolioPage.svelte` called `useInvestorPort().rentEstimate(...)` once in `onMount`; `pnpm build:root`.
- RED: `opening and reloading the portfolio with a key and stored rows spends 0 RentCast calls` failed, "RentCast calls from the portfolio page", expected 0, received 1. The sample-mode twin stayed green (sample mode serves fixtures with no network), so the live-mode test is the one that guards D-18.
- Reverted with `git checkout -- PortfolioPage.svelte`, rebuilt, both zero-call tests GREEN; `grep -c gateway PortfolioPage.svelte` is 0.
- A first attempt ran against a stale build (the build command was typed from the wrong directory and did not run) and showed green; it was discarded and redone from the repo root.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Undo always failed in a real browser**
- **Found during:** Task 3 (remove then Undo tests: "Could not restore ... Try adding it again.")
- **Issue:** `PortfolioPage` kept the removed row in `$state`, so `restoreProperty(u.prior)` handed IndexedDB a Svelte proxy, which cannot be structured-cloned. Unit tests with plain objects could not see it.
- **Fix:** pass `$state.snapshot(u.prior)`, with a comment.
- **Files:** PortfolioPage.svelte. **Commit:** 1e86c89b

**2. [Rule 1 - Bug] Focus lost after save, remove and Undo**
- **Found during:** Task 3 (focus on `#portfolio-undo` was `inactive`; heading not focused after save)
- **Issue:** focus was set one `tick()` after the write, before the live list re-rendered, and bits-ui returned focus to the previously focused element (Add button) when the dialog closed, and the confirm dialog's teardown took it back on card removal.
- **Fix:** the DealsList pending-focus pattern in `PortfolioPage` (an effect focuses the target once the live list shows the change; used for save, remove to Undo line, Undo to restored heading), and `onCloseAutoFocus` preventDefault in `PropertyDialog` so the page owns focus after close. This replaces the "no handshake" shortcut noted in 25-07.
- **Files:** PortfolioPage.svelte, PropertyDialog.svelte. **Commit:** 1e86c89b

**3. [Rule 3 - Blocking] Phase 23 calendar button overflowed at 375 px with text spacing**
- **Found during:** Task 3 root group B: `layout.spec.ts` "text spacing overrides keep agent/today/ usable" (23 px overflow, deterministic).
- **Issue:** `CalendarExport.svelte`'s "Download a calendar file (.ics)" button is `whitespace-nowrap` and wider than 375 px under WCAG 1.4.12 spacing. Agent code is unchanged since 25d3ca9, so Phase 25 did not cause it; it blocks the layout gate this plan must pass.
- **Fix:** `h-auto min-h-11 py-2 whitespace-normal` on that button so the label wraps. layout.spec.ts then passed in full on both projects.
- **Files:** CalendarExport.svelte. **Commit:** fdf12fa3

### Test-side corrections (not app bugs)

- The owned deal card keeps `data-mark-owned` on its "Marked as owned" link by design (no `?from=`); the spec asserts the href has no `from=` instead of expecting the attribute to vanish.
- The dialog has no `data-expense-total` hook; the spec asserts the footer text `Operating expenses: $760 a month` instead.
- The plan's sweep states (empty, dialogs, errors, confirm, Undo, Owned card, four-card overview) live in `portfolio.spec.ts`; `sweep.spec.ts` gets the bare route in both modes. `seed-all.ts` was touched (not in files_modified) only to export the seeded name.

## Not verified

- The page's loading state is not axe-checked in a browser (it lasts one frame after hydration); it is covered only by the SSR shell test.
- bits-ui `onOpenChange` on a parent-set `open = false`: exercised indirectly (save, Escape, Discard all behave), no direct assertion.
- The `configured` project and a whole-suite run are plan 25-11. The full `pnpm test:unit` was not rerun here.
- No real-device checks (iOS/Android), no calendar-import checks: owner UAT.
- No new tests were added for the CalendarExport wrap fix beyond the existing layout gate.

## Known Stubs

None.

## Self-Check: PASSED

portfolio.spec.ts exists; commits 61c46f7d, a744996f, 1e86c89b and fdf12fa3 are in `git log`.
