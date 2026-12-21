# Phase 28: Investor Depth - Research

**Researched:** 2026-12-21
**Domain:** Pure finance grid over existing `analyze()`, accessible static table, chrome-free print route (SvelteKit 3 / Svelte 5.58, prerendered, browser-only)
**Confidence:** HIGH (everything below was read from the repo as it stands; no external libraries involved)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- D-01: 9 by 9 grid: nine rates by nine rents, saved deal in the centre.
- D-02: Steps 0.5 percentage point (rate) and 5% of saved rent (rent). Full grid = rate +/-2 points, rent +/-20%. Whole multiples of slider steps (0.25 pt, 1%), inside slider spans.
- D-03: Range fixed. No presets, no free-text step entry.
- D-04: A step out of bounds (e.g. rate below 0%) drops its row or column. Grid can be smaller than 9x9 with the saved deal off-centre; a short note says why.
- D-05: On phone the full table scrolls sideways inside its own labelled, keyboard-reachable region with the rate column pinned. Page never scrolls sideways. One layout only.
- D-06: Rates down the rows, rents across the columns.
- D-07: Headers show actual values (6.50%, $2,100), not the change. Saved row and column headers also say "saved".
- D-08: Cells below the line (cash flow below $0, DSCR below 1.0) get a neutral flag: small icon plus plain text (e.g. "below $0"). Never colour alone, never judgment words. Thresholds are the analyzer's own.
- D-09: Metric picker: monthly cash flow (first), cash-on-cash, DSCR. Cap rate left out.
- D-10: Plain static table. Cell click does nothing, no cell focusable, no `role="grid"`.
- D-11: Saved-deal cell has a visible outline and the word "Saved" in it.
- D-12: One line per property: address, units, monthly rent, monthly costs, cash flow, loan balance and equity, from figures the portfolio page already computes. No per-unit rows.
- D-13: Sections: property table, totals, lease-end list (existing 90-day window), "where the figures come from" line (owner's own entries, date each property last entered).
- D-14: Hide-addresses checkbox before printing replaces each address with "Property 1", "Property 2"... Addresses show by default. Setting must not travel in the URL as property data.
- D-15: No page cap. Rows never split, table header repeats per page, totals stay together. Test with a 25-property synthetic sample.
- Carried forward: grid built from the saved deal's inputs, never from slider overrides, never changes the saved deal; baseline cell equals saved analysis exactly (prove with a test). Real `<table>` with caption and `scope` on both axes. No "best" cell, ranking, verdict or forecast wording. Summary uses chrome-free `(print)` route + `window.print()`, `noindex`, disclaimer top and bottom, generated-on date, visible "Sample data" banner from sample data. No valuation/tax wording. New strings in a copy module under the banned-terms check. Grid lazy-loads with the existing what-if island. 60 KB limit and 2,048 B headroom never raised; re-measure `/investor/analyze/` before building. Light theme only, Svelte stays 5.58.0, synthetic fixtures only.

### Claude's Discretion
- Where the grid sits on the analyzer page relative to the what-if panel.
- Letter versus A4 handling in print CSS.
- Exact wording of flags, the out-of-bounds note, the "Sample data" banner and the figures-source line.
- Where the print button and hide-addresses checkbox live on the portfolio page.
- How the lease-end list names a property when addresses are hidden (same "Property n" label as the table).

### Deferred Ideas (OUT OF SCOPE)
- Click a cell to load its rate and rent into the sliders (declined, D-10).
- Range presets (declined, D-03).
- Grid in the printed memo.
- Per-unit rows on the summary (declined, D-12).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| INV-15 | Rate-by-rent grid for a saved deal, one metric at a time, baseline cell equals saved analysis exactly | Build each cell as `analyze(applySensitivity(inputs, {rentCents, rateMilli}))`; `applySensitivity` returns the SAME inputs object at the baseline, so the centre is `analyze(inputs)` by construction (see Pattern 1, Pitfall 1) |
| INV-16 | Real table, screen reader + phone width, baseline marked in text, no ranking/"best" | Table markup pattern, scroll-region pattern from `MemoPrintout.svelte`, Pitfalls 3-5 |
| INV-17 | Dated portfolio summary with totals + disclaimer, no row split across pages | New `(print)/print/portfolio/` route on `PrintReport` + `portfolio-view.ts` figures; `print.css` already has `tr{break-inside:avoid}` and `thead{display:table-header-group}` (Pattern 3, Pitfall 7) |
| INV-18 | "Sample data" banner when printed from sample data | `PrintReport` already renders the chip (`CHIP_SAMPLE = 'Sample data'`) when `sample` is true; the print route has no data runtime so sample is selected by `?sample=1` (Pitfall 6) |
</phase_requirements>

## Summary

Both features are thin views over code that already exists. The grid needs no new maths: `sensitivity.ts` already has `applySensitivity`, `leverBaselines`, `leverValueAt`, `leverBounds` and `leverAvailability`, and the grid is a double loop that applies two levers to the saved inputs and runs the unchanged `analyze()`. The baseline equality requirement falls out of `applySensitivity` returning the identical inputs object when a lever equals its baseline. The summary needs no new maths either: `buildPortfolioView()` in `portfolio-view.ts` already yields per-property `OwnedFigures`, `portfolioTotals` and `leaseEnds`. It is a new chrome-free route that reuses `PrintReport.svelte` (which already renders the toolbar, generated-on date, short disclaimer on top, "Important" disclaimer at the end, and the "Sample data" chip) and the memo's table classes.

Three findings change the plan relative to CONTEXT.md. (1) `/investor/analyze/` is NOT a budget-gated route: it measures 252,903 B gz of initial JS on the root build (253,250 B configured), far above 60 KB, and the oracle only gates the 12 tool/audience/feedback/trust/extension pages. The "60 KB + 2,048 B headroom" cannot be a gate on this route, so the plan must say what "re-measure" means (see Open Question 1). The grid should still be a dynamic import so it adds nothing to the initial load. (2) The `(print)` layout has no DataShell/data runtime, so the portfolio print route cannot know "sample mode" the way the portfolio page does; follow the snapshot precedent (`?id=sample`) with `?sample=1`. (3) The portfolio record has both `name` and `address`; hiding addresses must also keep names off the sheet, or the privacy option leaks.

**Primary recommendation:** Add one pure function `sensitivityGrid()` in `packages/core/src/finance/sensitivity-grid.ts` built only from `applySensitivity` + `analyze`, one lazy-loaded `SensitivityGrid.svelte` mounted by the analyzer for a saved, unmodified deal, and one `(print)/print/portfolio/+page.svelte` on `PrintReport`; register the new print route in the five places the repo pins routes.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Grid cell maths | Browser (pure core fn) | none | No backend exists; pure function in `@tran/core/finance` reusing `analyze()` |
| Grid rendering / metric picker | Browser (Svelte island, lazy) | none | Static table; picker state is local UI state |
| Saved deal source of truth | Browser / IndexedDB (Dexie `deals`) | none | The analyzer form already mirrors it when the deal is saved and unmodified |
| Portfolio summary figures | Browser (`buildPortfolioView`) | IndexedDB (`listProperties`) | Same figures as the portfolio page, no second formula |
| Print layout, page breaks | Browser print CSS (`print.css`) | none | `window.print()` is the PDF path (project rule); no pdfmake |
| Sample flag for the banner | Prerendered route + URL flag | `buildSampleProperties(today)` | Print layout has no DataShell; samples are never stored (D-23 of Phase 25) |
| Static route registration | Build/CI scripts | tests | Route lists are pinned by tests (see Registration checklist) |

## Standard Stack

No new dependency. Everything is in the repo already.

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@tran/core/finance` (`analyze`, `applySensitivity`, `leverBounds`, `leverValueAt`, `leverBaselines`, `leverAvailability`) | repo | cell values, step values, bounds, availability | The only formulas; guarantees baseline equality |
| `@tran/core/format` (`usd`, `pct`, `ratio`, `rateLabel`, `NOT_AVAILABLE`, `longDate`) | repo | header and cell text | Same strings as the analyzer/panel |
| `PrintReport.svelte` + `print.css` | repo | toolbar, date line, disclaimers, sample chip | Reused by memo and snapshot [VERIFIED: codebase read] |
| Svelte 5.58.0, SvelteKit 3.4.1 | pinned | runes UI, prerendered routes | Project constraint |
| `@lucide/svelte` | repo | flag icon (`CircleAlert`/`TriangleAlert` style, as the panel and memo already use) | Existing icon set |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `window.print()` | pdfmake | Locked out by CLAUDE.md reconciliation (print CSS is primary); adds a lazy chunk and a second layout |
| New formulas for grid | Closed-form payment/DSCR | Forbidden: breaks the baseline-equality guarantee |

**Installation:** none. **Package Legitimacy Audit:** not applicable, no packages installed; slopcheck not run.

## Architecture Patterns

### System Architecture Diagram

```
Saved deal in analyzer (s.dealId set, !s.unsaved, s.parsed.inputs ready)
   |  lazy: import('./SensitivityGrid.svelte') when its disclosure opens
   v
SensitivityGrid.svelte -- metric picker (cash flow | CoC | DSCR)
   |  inputs (NOT sens.overrides / sens.adjusted)
   v
sensitivityGrid(inputs) [core, pure]
   |-- leverAvailability(inputs): rent ok? rate ok? else -> "not available" note, no grid
   |-- leverBaselines(inputs) -> base rent cents, base rateMilli
   |-- rows: k=-4..4 -> rateMilli = leverValueAt('rate', base, 2k); keep if 2k in leverBounds.minIndex..maxIndex
   |-- cols: j=-4..4 -> rentCents = leverValueAt('rent', base, 5j); keep if 5j in leverBounds range
   |-- cell = analyze(applySensitivity(inputs, {rentCents, rateMilli}))   (centre = analyze(inputs) exactly)
   v
{ rows[], cols[], cells[][] of {cashFlowMonthly, cocPct, dscr + below-line booleans}, baseline {r,c}, dropped notes }
   v
<table> caption + scope headers, "Saved" cell, flag icon+text, in a labelled scroll region

Portfolio page (visible.state real|sample) --link--> /print/portfolio/ [?sample=1]
   v
(print) layout (chrome-free, noindex) -> +page.svelte onMount:
   sample ? buildSampleProperties(localToday()) : listProperties()
   v
buildPortfolioView(props, today) -> cards[].figures, totals, leaseEnds
   v
PrintReport(sample, title, preparedAt, disclaimers) > summary table (+ hide-addresses checkbox, print-hidden) + totals (print-keep) + lease list + sources line
```

### Recommended Project Structure
```
packages/core/src/finance/
  sensitivity-grid.ts          # pure grid fn (new), export from finance/index.ts
  sensitivity-grid.test.ts     # unit + property test (new)
apps/web/src/lib/features/investor/analyzer/
  SensitivityGrid.svelte       # lazy island (new)
  grid-copy.ts                 # all strings (new; under features/investor so banned-terms scans it)
  load-grid.ts                 # sole dynamic import, like load-slider.ts (new)
  SensitivityGrid.browser.test.ts, grid-copy.test.ts (new)
apps/web/src/lib/features/investor/portfolio/
  summary-model.ts (+ .test.ts) # rows/labels/hide-addresses mapping over buildPortfolioView (new)
  summary-copy.ts              # strings (new)
  PortfolioSummary.svelte (+ .ssr.test.ts)
apps/web/src/routes/(print)/print/portfolio/+page.svelte   # new
apps/web/tests/e2e/investor/sensitivity-grid.spec.ts, portfolio-print.spec.ts   # new
```

### Pattern 1: grid built from saved inputs through the existing path
**What:** one loop, no formulas. Source: `packages/core/src/finance/sensitivity.ts` (read), `analyze.ts` (read).
```typescript
// Sketch, not final code
const base = leverBaselines(inputs);                // { rentCents, rateMilli }
const rate = leverBounds('rate', base.rateMilli!);  // minIndex/maxIndex in 250-milli indices
const rent = leverBounds('rent', base.rentCents);
const rows = [-4,-3,-2,-1,0,1,2,3,4].filter(k => 2*k >= rate.minIndex && 2*k <= rate.maxIndex);
const cols = [-4,...,4].filter(j => 5*j >= rent.minIndex && 5*j <= rent.maxIndex);
const rateAt = (k: number) => leverValueAt('rate', base.rateMilli!, 2*k);   // 500 milli = 0.5 pt
const rentAt = (j: number) => leverValueAt('rent', base.rentCents, 5*j);    // 5% of saved rent
const cell = (k, j) => analyze(applySensitivity(inputs, { rentCents: rentAt(j), rateMilli: rateAt(k) }));
```
Facts that make this exact: `leverValueAt('rent', b, i) = b + mulBps(b, i*100)` so rent steps are integer cents with the same half-away rounding the sliders use; rate index 1 = 250 milli so a 0.5 pt step is index 2; `applySensitivity` treats a lever equal to its baseline as "no change" and returns the same `inputs` object when neither differs, so the centre cell is `analyze(inputs)` with no recomputation path that could differ. Use the `k===0 && j===0` cell from that same call, never a separate "saved" analysis. The below-line flags use the analyzer's own integer rules: cash flow `< 0` on `cashFlowMonthly` (cents), DSCR below 1.0 as the integer compare `noiMonthly < paymentMonthly` (the `dscrOk` rule in `sensitivity.ts`, not `dscr < 1` on a float). Cash-on-cash has no analyzer threshold, so it never gets a flag. `null` metrics (blank rate, no loan) show `NOT_AVAILABLE` plus the reason text and no flag.

### Pattern 2: table + scroll region (copy from `MemoPrintout.svelte`)
`<div role="region" tabindex="0" aria-labelledby=... class="overflow-x-auto ...">` wrapping `<table>` with `<caption>`, `<thead><tr><td/> + <th scope="col">`, and `<th scope="row">` in the first column. The region is the only focusable element (D-10: cells are not focusable). Pin the rate column with `position: sticky; left: 0` on the row `<th>` and an opaque `bg-card` so scrolled cells do not show through. The corner cell should be an empty `<td>` or a `<th>` with a visually-hidden "Rate / Rent" label; do not leave an empty `<th>` (axe `empty-table-header`). The CSP is hash mode with `style-src-attr` locked, so use Tailwind classes only, no inline `style=` (see PrintReport comment).

### Pattern 3: chrome-free print route
Copy `(print)/print/memo/+page.svelte`: states `hydrating | not-found | ready`, read params in `onMount`, set `document.title = printTitle(...)` style "Portfolio summary - YYYY-MM-DD", render `<PrintReport title sample preparedAt provenance disclaimer disclaimerFull backHref backLabel onprint>`, focus `[data-print-button]` after ready, never print on load. `PrintReport` supplies the generated-on line (`Prepared {longDate} with Tran Real Estate Tools`), short disclaimer at top (`[data-print-disclaimer-short]`), the "Important" block last (`[data-print-important]`), and the sample chip + sentence. Pass a portfolio-specific `sampleSentence` (the default sentence talks about "the property, the estimates"). The shared `print.css` already sets `tr {break-inside: avoid}`, `thead {display: table-header-group}` (header repeats), `.print-keep {break-inside: avoid}` and `h1-h3 {break-after: avoid}`. Put totals in a `print-keep` section and give that section a heading; the property table stays `break-inside: auto` (long tables must flow). Tailwind `print:` utilities live in a cascade layer and lose to unlayered `print.css` (STATE 09-18), so any override that fights `print.css` must be an unlayered component `<style>` rule.

### Pattern 4: hide-addresses without a URL
Put the checkbox on the print page itself (inside the `PrintReport` children, wrapped in `data-print-hidden` so print.css hides it), as local `$state`. No URL, no storage. This satisfies D-14 ("before printing"; "must not travel in the URL") with zero persistence and no portfolio-page change. Labels: map by display order, `Property ${i+1}`; build the lease list names from the same map so both use one label. The mapping must hide `name` as well as `address` (records carry both, `PortfolioData.name`/`address`), and the document title and any `aria-label` must use the label too. Notes (`PortfolioData.notes`) are never printed.

### Anti-Patterns to Avoid
- **Building the grid from `SensitivityState.overrides`/`sens.adjusted`:** the saved-deal baseline would move with the sliders (ARCHITECTURE.md H3). Read `s.parsed.inputs` only when the deal is saved and `!s.unsaved`.
- **Recomputing the baseline as a separate "saved analysis":** use the grid's own centre call, and prove equality in a test against `analyze(deal.inputs)` from Dexie.
- **`role="grid"`, `tabindex` on cells, hover/click handlers:** D-10.
- **Marker words "Highest/Lowest" like `CompareTable`:** forbidden here; no ranking, no bold-the-best.
- **Colour-only flags:** icon + text, like the compare marks.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Cell metrics | New payment/DSCR/CoC formulas | `analyze(applySensitivity(...))` | Baseline equality, cent exactness |
| Step values and bounds | Float `rate + 0.5` | `leverValueAt`, `leverBounds` | Integer milli-percent and cents, same bounds as sliders |
| Not-available reasons | New copy | `REASON` map in `SensitivityPanel` / `form-model` `fieldName` style | Same words as the analyzer (extract to a shared export if reused) |
| Print shell, date, disclaimers, sample chip | New print layout | `PrintReport.svelte` | Pinned by memo/snapshot E2E; stays consistent |
| Page-break behavior | JS pagination | `print.css` rules + `print-keep` | Browser handles it; JS pagination is the thing that breaks across printers |
| Portfolio figures/totals/lease list | Re-deriving in the route | `buildPortfolioView` | One source, same numbers as the page |
| Sample properties | New fixture | `buildSampleProperties(today)`; for the 25-property test add a synthetic fixture (see Validation) | Existing fixtures are real-data-guard clean |
| Table scroll a11y | Custom widget | Labelled focusable `role="region"` | Established in `MemoPrintout.svelte` |

## Common Pitfalls

### Pitfall 1: Rate baseline drift from milli rounding
**What goes wrong:** `leverBaselines.rateMilli = Math.round(annualRatePct * 1000)`. A saved rate with more than 3 decimals (6.3333) makes the baseline row's `rateMilli/1000` differ from the saved rate.
**Why:** the lever grid is milli-percent. **How to avoid:** never rebuild the centre; `applySensitivity` skips an unchanged lever, so the centre uses the original inputs. Also check `parseRateInput` decimals: if it allows more than 3, label headers from `rateMilli` (the grid's own numbers) and add a unit test with such a rate that asserts the centre equals `analyze(inputs)` while off-centre rows are `base +/- n*500` milli. **Warning sign:** centre cell off by a cent while the picture "looks right".

### Pitfall 2: Grid shown for an unsaved or edited deal
`s.parsed.inputs` is the live form. If the grid is shown while `s.unsaved`, its "Saved" cell is not the saved deal. Render the grid only when `s.dealId && !s.unsaved && s.analysis`; otherwise a short note ("Save your changes to see how this deal moves"). Do not read `getDeal()` again just for this; `savedSnapshot` equality already means form equals saved.

### Pitfall 3: Unavailable levers
`leverAvailability` returns not-ok for cash financing, blank rate, zero loan, and zero rent. Cash-flow and CoC do not vary with rate on a cash deal, DSCR is null. Show an explanatory note instead of a degenerate grid (reuse `disabledReason` text from `sensitivity-format.ts`).

### Pitfall 4: Dropped rows/columns and the saved-cell position
Rate below 0 is the realistic case (rates under 2%): rows with `2k < minIndex` drop. The saved row is then not the centre; mark it by identity (`k===0`), never by position. Header "saved" text and the "Saved" word in the cell come from that flag. Rent above `MAX_CENTS` is the other drop. Tell the user why in one sentence (D-04).

### Pitfall 5: Screen-reader and axe issues in wide tables
Caption must say what metric is shown and that it changes with the picker (also announce the change once via `announce()` from `platform-ui.ts`, not a live region on the table, same as the what-if panel). Use real `<th scope>` on both axes; add visually-hidden text in each flagged cell ("below $0") so the flag is not icon-only; the saved cell carries visible text "Saved". A 9x9 table is 81 cells: do not give every cell an `aria-label`; the headers carry the context. Check at 375 px that `document.documentElement.scrollWidth <= innerWidth` (existing portfolio spec pattern at 619-720) and that the region is keyboard-reachable and has an accessible name.

### Pitfall 6: Sample flag on the print route
`(print)/+layout.svelte` has no DataShell, so `useModeSource()` (`runtime.mode?.source`) is null there. Use a URL flag that selects the fixture, not a stored property: `print/portfolio/?sample=1` renders `buildSampleProperties(localToday())`, banner on; any other load reads `listProperties()` and, if empty, shows a not-found style panel ("Nothing to print yet", link back), never a blank sheet. The portfolio page emits `?sample=1` only when `visible.state === 'sample'` (real rows hide samples, `pickVisible` D-23). The banner is derived from the data actually rendered, so a real-row printout can never carry it and a sample printout can never lack it. Do not import `lib/data` in this route (the snapshot route has a boundaries test for the same reason; copy it).

### Pitfall 7: "No row splits" is hard to prove
`tr { break-inside: avoid }` is already global in print media. Chromium honours it for table rows. There is no existing per-row split assertion in the repo; the snapshot/memo specs only check page counts. Practical proof: (a) in print emulation assert computed `break-inside: avoid` on every body `tr`, `display: table-header-group` on `thead`, and `print-keep` on the totals section; (b) `page.pdf({ preferCSSPageSize: true })` for the 25-property sample and assert page count > 1 and <= a measured budget; (c) a deliberate-fail control (remove the rule in the page, assert the check notices), per the owner's mutation-test habit; (d) leave one owner UAT row for a real printer/Safari/Firefox, recorded as deferred, not passed. Do not claim pixel-level proof that the repo cannot produce. Note `PrintReport` page counter uses `@page` margin boxes that Firefox ignores.

### Pitfall 8: Overflow containers in print
`overflow-x-auto` regions can clip or force a single fragment in print. `MemoPrintout` uses `print:overflow-visible`; keep that on the summary table's wrapper, and make the on-screen table fit the 816 px sheet (7 columns of short figures; address column wraps with `break-words`).

### Pitfall 9: Cash-flow wording
Summary and grid must not say "estimate of value", "profit", "return", "projection", "best", "safe". Totals note should mirror `TOTALS_NOTE` ("Totals come from the rents, expenses, loan balances and value estimates you entered"). The existing portfolio `copy.test.ts` runs `checkAdviceLanguage` over every export of the copy module; write a matching test for the new copy modules. Add `apps/web/src/routes/(print)/print/portfolio/` to `INVESTOR_SCOPES` in `scripts/lib/banned-terms-rules.mjs` (it lists `print/memo/` only) and pin it in `scripts/banned-terms.test.ts`.

### Pitfall 10: Loan and equity columns with partial data
`OwnedFigures.loanBalanceCents`/`equityCents` are null when not entered; show `NOT_AVAILABLE` (the page does the same) and in totals keep `equityCovered` wording (`coverageLine`) so a partial total is never presented as the whole.

## Runtime State Inventory

Not a rename/refactor phase: omitted. No schema change (CONTEXT). The only persisted state touched is read-only (`deals`, `portfolio` tables).

## Registration checklist for the new print route (`print/portfolio/`)

Pinned in tests; a missed one fails CI by design (README "Adding or removing a page").

| Place | Change |
|-------|--------|
| `apps/web/tests/e2e/routes.ts` | add `'print/portfolio/'` to `PRINT_ROUTES` (drift test `routes-drift.spec.ts` compares to the build; `isPrintRoute` drives layout/routing specs automatically) |
| `scripts/assert-csp.mjs` `EXPECTED_PAGES` + `scripts/assert-csp.test.ts` | add `'print/portfolio/index.html'`; test pins counts, update the total |
| `apps/web/kit.options.js` `prerender.entries` | add `'/print/portfolio/'` (also linked from the portfolio page; listing it keeps `handleUnseenRoutes: 'fail'` safe) |
| `README.md` Routes table | add the row (a test pins README vs routes) |
| `apps/web/src/lib/seo/paths.test.ts` | add `['/(print)/print/portfolio', '/print/portfolio/']` |
| `scripts/lib/banned-terms-rules.mjs` `INVESTOR_SCOPES` + `scripts/banned-terms.test.ts` | add the route folder |
| `apps/web/tests/e2e/disclaimers.spec.ts` | add a row for the new route (disclaimer present, print routes have no chrome) |

The sitemap/SEO side needs nothing beyond `noindex` (inherited from `(print)/+layout.svelte`); confirm with `pnpm seo:assert`. The grid adds no route.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node + pnpm | all | yes (repo toolchain) | per `packageManager` | none needed |
| Builds `apps/web/build`, `build-sub`, `build-configured` | e2e, budget | present, built 2026-12-20 | stale vs new code | rebuild with `pnpm build:root` etc. |
| Chromium via Playwright | e2e, `page.pdf()` | project dependency (not probed this session) | 1.65.1 pinned | none |
| RentCast / AI | none | not used | n/a | Both features make zero network calls; assert it like `portfolio.spec.ts` 423-455 |

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Frameworks | Vitest 5.1.2 (projects `core`, `web`, `web-browser`), Playwright 1.65.1 (projects `root`, `sub`, `configured`), axe via `expectNoAxeViolations` helper |
| Config files | `vitest.config.ts` (root projects), `apps/web/playwright.config.ts`, `apps/web/vitest.browser.config.ts` |
| Quick run | `pnpm exec vitest run --project core packages/core/src/finance/sensitivity-grid.test.ts` |
| Full suite | `pnpm test:unit` then `pnpm build:root && pnpm --filter web exec playwright test --project=root --workers=2` (run one Playwright project at a time) |

Command forms are inferred from the config names above [ASSUMED: exact `--project` flag spelling for the root vitest config; confirm the first time you run it].

### Phase Requirements -> Test Map
| Req | Behavior | Layer | Command | Exists |
|-----|----------|-------|---------|--------|
| INV-15 | centre cell equals `analyze(inputs)` for every metric; property test over random inputs/rates (incl. >3-decimal rate); off-centre cells equal `analyze` of hand-built inputs | core unit | `pnpm exec vitest run --project core packages/core/src/finance/sensitivity-grid.test.ts` | Wave 0 |
| INV-15 | grid never uses overrides; saved deal and form unchanged after interaction (no IndexedDB writes, pattern at `sensitivity.spec.ts` 120) | e2e | `pnpm --filter web exec playwright test --project=root --workers=2 tests/e2e/investor/sensitivity-grid.spec.ts` | Wave 0 |
| INV-15 | E2E: the saved cell text equals the results panel figure for the saved deal; edit a field -> grid gated until saved | e2e | same | Wave 0 |
| INV-15 | out-of-bounds drop (rate 1% -> rows below 0 removed, note shown, saved row off-centre) | core unit + browser component | core cmd; `pnpm exec vitest run --project web-browser apps/web/src/lib/features/investor/analyzer/SensitivityGrid.browser.test.ts` | Wave 0 |
| INV-16 | caption, `scope=col/row`, saved header text, flag icon + text, no `role=grid`, no focusable cells, no best/rank wording | browser component + SSR | web-browser cmd; `--project web` for `*.ssr.test.ts` | Wave 0 |
| INV-16 | 375 px: no page sideways scroll, region focusable and named, rate column visible while scrolled; axe at 1280 and 375 | e2e | sensitivity-grid.spec.ts | Wave 0 |
| INV-16 | grid chunk lazy: not requested until the disclosure opens; load-failure message (pattern: `load-slider.ts` count test) | browser component | web-browser cmd | Wave 0 |
| INV-16 | copy: banned terms and `checkAdviceLanguage` over grid copy | unit | `pnpm exec vitest run --project web apps/web/src/lib/features/investor/analyzer/grid-copy.test.ts` and `pnpm banned` | Wave 0 |
| INV-17 | summary model: rows, totals equal `portfolioTotals`, lease list uses same labels; hide-addresses removes name AND address everywhere | web unit | `pnpm exec vitest run --project web apps/web/src/lib/features/investor/portfolio/summary-model.test.ts` | Wave 0 |
| INV-17 | print e2e: toolbar hidden in print media, date line, disclaimer top and `[data-print-important]` last, print only on click (`stubPrint`/`printCount`), 25-property synthetic sample: `tr` break-inside avoid, thead repeats, totals `print-keep`, PDF page count within budget, hide-addresses toggle, URL has no address and no hide flag | e2e (print media) | `pnpm --filter web exec playwright test --project=root --workers=2 tests/e2e/investor/portfolio-print.spec.ts` | Wave 0 |
| INV-17 | real rows empty -> "nothing to print" panel, not a blank sheet; zero network calls | e2e | same | Wave 0 |
| INV-18 | `?sample=1` renders chip "Sample data" + sentence on screen and in print emulation; a real-row printout has none | e2e | portfolio-print.spec.ts | Wave 0 |
| INV-17/18 | route registered everywhere | unit + e2e | `pnpm exec vitest run --project web apps/web/src/lib/seo/paths.test.ts`; `pnpm exec vitest run --project scripts scripts/assert-csp.test.ts scripts/banned-terms.test.ts`; `routes-drift.spec.ts`; `pnpm csp:assert && pnpm seo:assert` | existing, edit |
| a11y | axe on `print/portfolio/` is picked up by the route-walk specs once added to `ROUTES` | e2e | `pnpm --filter web exec playwright test --project=root --workers=2 tests/e2e/a11y.spec.ts tests/e2e/routing.spec.ts tests/e2e/layout.spec.ts` | existing |

### Sampling Rate
- Per task commit: the relevant quick unit command above.
- Per wave merge: `pnpm test:unit`, `pnpm check`, `pnpm lint`, `pnpm banned`, `pnpm ui:guard`.
- Phase gate: `pnpm build:root`, `build:sub`, `build:configured`, `pnpm csp:assert`, `pnpm seo:assert`, `pnpm budget:assert`, then e2e per project one at a time with `--workers=2`, `pnpm audit:deps` before any push (owner rule).

### Wave 0 Gaps
- [ ] `sensitivity-grid.test.ts` (core), `SensitivityGrid.browser.test.ts`, `grid-copy.test.ts`, `summary-model.test.ts`, `PortfolioSummary.ssr.test.ts`
- [ ] `sensitivity-grid.spec.ts`, `portfolio-print.spec.ts` (e2e)
- [ ] a 25-property synthetic fixture, hand-authored, fictional addresses, under `portfolio/fixtures/` (the real-data guard scans that path), generated by a function (e.g. `buildLargeSampleProperties(today, 25)`) rather than 25 literals
- [ ] Mutation proof for page-break and baseline guards (planted failure, then revert), per the owner's migration-verification habit

## Security Domain

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication / V3 Session | no | none (no accounts, no backend) |
| V4 Access Control | no | local data only |
| V5 Input Validation | yes (small) | `?id=`/`?sample=` read as plain strings; grid inputs come from validated deal records; no new user text fields |
| V6 Cryptography | no | none |
| Privacy | yes | hide-addresses must remove name and address from DOM, title and print; no property data in URLs; `noindex` inherited |

### Known Threat Patterns
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Address leak when hidden (title, aria-label, lease list, alt text) | Information disclosure | one label map used by every consumer; E2E asserts the real address string appears nowhere in `document.body.innerText` or `document.title` when hidden |
| Address or property data in the URL | Information disclosure | only `?sample=1`, no checkbox state in URL; assert in E2E |
| XSS via property name/address | Tampering | Svelte text interpolation only, never `{@html}` |
| Inline styles blocked by CSP (hash mode, `style-src-attr`) | n/a | Tailwind classes only; `csp:assert` |

## State of the Art

Nothing external. `@page` margin-box page counters in `print.css` work in Chrome 131+ and Safari 18.2+, ignored by Firefox [CITED: comment in `print.css`].

## Open Questions

1. **The analyze route is not budget-gated.**
   - Known: `HARD` in `scripts/assert-budget.mjs` is tools, `for-*`, feedback, trust, extension (12 routes). `/investor/analyze/` measures 252,903 B gz initial JS (root) and 253,250 B (configured) with `initialJs()` against the 2026-12-20 builds. The 60 KB / 58 KB rules cannot apply to it.
   - Unclear: whether the owner meant a different measure (e.g. delta from before the phase) when CONTEXT says "re-measure /investor/analyze/ before building".
   - Recommendation: plan a "measure before and after" task using `initialJs()` on `investor/analyze/index.html` and `investor/portfolio/index.html` (root and configured), record the delta, expect zero because the grid is behind `import()`. Do NOT add the route to `HARD` (that would fail immediately). Put this question to the owner before execution if the planner wants a hard line; otherwise a delta of 0 B plus the lazy-chunk test is the defensible gate. Also confirm `finance/index.ts` re-export of the new fn does not grow the gated tool pages (tree-shaken; the `budget:assert` run on the 12 gated routes is the proof).
2. **Names vs addresses in the printed row.** D-12 lists "address" per property, D-14 hides "addresses". Records have both `name` and `address`. Recommendation: row label = address, falling back to name when blank; hidden = "Property n" and the name is never printed. Needs a one-line owner confirmation or the planner treats it as an assumption.
3. **Letter vs A4.** `print.css` sets no `size`, so the user's paper default applies (existing project decision). Recommendation: keep it; do not add `size`. The 7-column table must fit 7 in (Letter) and 6.7 in (A4) after margins: no fixed pixel widths.
4. **Where the grid mounts.** Recommendation: its own `<details>` section directly under `SensitivityPanel` in the results column (lazy on first open, like the panel); not inside the panel, which is already a three-lever state machine. Mount point is `AnalyzerPage.svelte` line ~284.
5. **Exact `--project` spelling** for root Vitest commands is inferred; verify on first run.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Root vitest accepts `--project core|web|web-browser|scripts` with a file path as written | Validation Architecture | Commands need a tweak; no design impact |
| A2 | `parseRateInput` can accept more than 3 decimals (Pitfall 1) | Pitfalls | If it caps at 3, the drift case cannot occur; the test is then simply a guard |
| A3 | Row label should be address (name as fallback) and hiding also hides name | Open Q2 | Owner may want name shown; trivial copy change |
| A4 | Chromium honours `tr {break-inside: avoid}` and repeats `thead` in `page.pdf()` for the 25-row case | Pitfall 7 | If a row still splits, add `display:block` fixes; the E2E would catch it only via the proxy checks, hence the owner UAT row |
| A5 | `page.pdf()` page count is a usable proxy for "paginates" | Validation | Weak but consistent with existing snapshot/memo specs |

## Sources

### Primary (HIGH confidence, read in this session)
- `packages/core/src/finance/sensitivity.ts`, `analyze.ts`, `portfolio.ts`, `finance/index.ts`
- `apps/web/src/lib/features/investor/analyzer/AnalyzerPage.svelte`, `SensitivityPanel.svelte`, `sensitivity-state.svelte.ts`, `deal-data.ts`, `load-slider.ts`
- `apps/web/src/lib/features/investor/portfolio/portfolio-view.ts`, `PortfolioPage.svelte`, `PortfolioView.svelte`, `copy.ts`, `schema.ts`, `fixtures/sample-portfolio.ts`, `dates.ts`
- `apps/web/src/lib/features/shared/print/PrintReport.svelte`, `print.css`; `(print)/+layout.svelte`, `print/memo/+page.svelte`, `print/snapshot/+page.svelte`; `memo/MemoPrintout.svelte`, `print-model.ts`
- `scripts/assert-budget.mjs` (and ran `initialJs` on the existing builds), `docs/RUNBOOK.md` JS budget section, `scripts/lib/banned-terms-rules.mjs`, `scripts/assert-csp.mjs`
- `apps/web/tests/e2e/routes.ts`, `investor/print.spec.ts`, `snapshot-print.spec.ts`, `investor/portfolio.spec.ts`, `investor/sensitivity.spec.ts`; `kit.options.js`; README Routes table
- `.planning/phases/28-investor-depth/28-CONTEXT.md`, `27-CONTEXT.md` (D-06), STATE.md grep entries

### Not re-read (CONTEXT says to build on them)
- `.planning/research/{FEATURES,ARCHITECTURE,PITFALLS,SUMMARY}.md`; milestone archives for phases 9, 24, 25

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH, nothing new
- Architecture: HIGH, direct code reading; the `applySensitivity` identity-return guarantee is in the source
- Pitfalls: HIGH for 1-6, 8-10; MEDIUM for 7 (browser print behaviour not exercised here)
- Budget: HIGH on measurement, MEDIUM on intent (Open Question 1)

**Research date:** 2026-12-21
**Valid until:** 2026-01-20 (codebase-bound; re-check if Phase 27 follow-ups touch `assert-budget.mjs` or `print.css`)
