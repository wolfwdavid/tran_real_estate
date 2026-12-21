---
phase: 28-investor-depth
plan: 06
subsystem: investor-print-gate
tags: [e2e, print, mutation-proof, budget, INV-17, INV-18]
requires: ["28-05"]
provides:
  - "portfolio-print.spec.ts: 8 e2e tests for the portfolio summary printout"
  - "Phase gate green; final budget figures; VALIDATION signed off"
affects: []
key-files:
  created:
    - apps/web/tests/e2e/investor/portfolio-print.spec.ts
  modified:
    - .planning/phases/28-investor-depth/28-VALIDATION.md
    - .planning/phases/28-investor-depth/28-BUDGET-MEASURE.md
requirements-completed: [INV-17, INV-18]
completed: 2026-12-21
---

# Phase 28 Plan 06: Print e2e, mutation proof, gate Summary

Eight Playwright tests prove the printed portfolio summary (print-on-click, print-media hiding, page-break CSS, hide-addresses privacy, sample banner, empty and error states, axe, overflow, zero network). Every guard was shown red under a planted failure, the phase gate is green, and all four initial-JS deltas are under the 2,048 B ceiling.

## Commits

| Task | Commit |
|------|--------|
| 1 print e2e spec | 4c878ee7 |
| 2 validation map and sign-off | f2273ca0 |
| 3 final budget measurement | 067395a8 |

Task 2: the map already carried real IDs from earlier plans (18 matches, no TBD); this plan set statuses to green.

## Mutation proofs (one build, three plants, then revert)

Planted together in one `pnpm build:root`, run against `portfolio-print.spec.ts` and `sensitivity-grid.spec.ts` (root, workers 2): 20 passed, 3 failed, exactly the three guards.

1. Page-break: `@media print { :global(tr) { break-inside: auto !important; } }` in `PortfolioSummary.svelte`. RED: `25 properties: page-break CSS and a multi-page PDF`, `expect(css.rows.filter(v => v !== 'avoid')).toEqual([])` received all 25 rows (`Expected -1 / Received +27`).
2. Hidden-address: lease label built from `property.name` in `summary-model.ts`. RED: `hide addresses ...`, `"Zephyr Holding 1" in body text (screen)` expected not to be contained.
3. Slider overrides (carried item 1, repeated on the current tree after the eager-chunk refactor): `return { kind: null, inputs: sens.adjusted ?? inputs }` in `AnalyzerPage.svelte`. RED: `what-if sliders do not change the grid (moving), and Apply gates it until saved`, `Expected: "$184" / Received: "$245"`.

Reverted with `git checkout -- <the three files>`, rebuilt root, reran both specs: 23 passed. `git status` afterwards showed only `.planning/config.json` modified plus the new spec.

## Gate results

| Command | Result |
|---------|--------|
| `pnpm test:unit` | pass: 438 files, 8,860 tests |
| `pnpm check` | pass: 0 errors, 0 warnings (web 3,359 files) |
| `pnpm lint` | pass: 0 errors, 1 warning (pre-existing GenerationPanel) |
| `pnpm banned` | pass (506 files) |
| `pnpm ui:guard` | pass (82 files) |
| `pnpm fixtures:check` | pass (7 files; HUD FMR OK) |
| `build:root`, `build:sub`, `build:configured` | pass |
| `pnpm csp:assert` | pass (50 pages, sub and configured) |
| `pnpm seo:assert` | pass (49 pages) |
| `pnpm budget:assert` | pass (12 gated routes within 60 KB) |
| Playwright `root` (a11y, routing, layout, routes-drift, disclaimers, sensitivity-grid, portfolio-print) | pass: 522 |
| Playwright `sub` (same specs) | pass: 522 |
| Playwright `configured` | pass: 58. This project only runs `*.configured.spec.ts`; the named specs are not matched by it ("No tests found" when passed explicitly), so the whole configured project was run instead |

## Final budget (gz bytes, `measure-initial-js.mjs`)

| Route | Build | Before | After | Delta |
|-------|-------|--------|-------|-------|
| /investor/analyze/ | root | 252903 | 254045 | +1142 |
| /investor/analyze/ | configured | 253250 | 254406 | +1156 |
| /investor/portfolio/ | root | 240900 | 242509 | +1609 |
| /investor/portfolio/ | configured | 241216 | 242823 | +1607 |

All under the 2,048 B default ceiling (default, owner may change); largest is 79% of it. Structural check: ten grid markers absent from every counted file of both builds; all ten present in lazy chunks `8Fjl_BzH.js` (root) and `NJExsXnr.js` (configured), neither in the counted list. grid code in eager closure: none. `assert-budget.mjs` unedited, no route added to HARD.

## Carried-forward items

1. Slider-overrides mutation proof: DONE (above).
2. Rendered-DOM hide check: DONE, body innerText and document.title scanned for all 25 names, addresses and street fragments, in screen and print emulation; rows and lease list read `Property N`; URL unchanged with empty query; untick restores addresses.
3. Real-data print, empty state, error state (IndexedDB open forced to throw), print-call count (0 on load, 1 after click), URL/title (no address, no hide flag), axe, and no horizontal scroll at 320/375/1280: DONE. The 320/375 check covers the whole summary page with 25 properties.
4. All three Playwright projects: DONE (see table).
5. Final budget: DONE, none over ceiling.
6. NOT COVERED: grid next to the sticky results column at 1024 px and wider; reason text of the cash-on-cash not-available case.

## Deviations

- Plan said "at most a budget you measure" for PDF pages: measured 8 pages for 25 properties, asserted `<= 10`.
- The Playwright `configured` project cannot run the named specs by design, so the full configured project was run (58 passed).
- Hide test checks the first line of each row header, because the row header also carries a "Last entered" line.

## Pending owner checks (not passes)

- Paper/PDF printing of the 25-property summary in Chrome, Safari and Firefox: DEFERRED.
- Real screen reader walk of the grid: DEFERRED.

## Not verified

Print layout was checked by computed CSS and a Chromium PDF page count only, not by eye. `pnpm audit:deps` not run (push gate, outside this plan). Nothing pushed.

## Known Stubs

None.

## Self-Check: PASSED

Spec file and commits 4c878ee7, f2273ca0, 067395a8 exist.
