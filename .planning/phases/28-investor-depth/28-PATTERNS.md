# Phase 28: Investor Depth - Pattern Map

**Mapped:** 2026-12-21
**Files analyzed:** 22 (14 new source, 3 edited source, 5 registration/test edits grouped)
**Analogs found:** 20 / 22 (2 partial: 25-property fixture, PDF/break-inside e2e)

Line numbers refer to the files as read on 2026-12-21. Paths are relative to the repo root.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `packages/core/src/finance/sensitivity-grid.ts` (+ export in `finance/index.ts`) | utility (pure) | transform | `packages/core/src/finance/sensitivity.ts` | exact |
| `packages/core/src/finance/sensitivity-grid.test.ts` | test | transform | existing `sensitivity` core tests | role |
| `apps/web/src/lib/features/investor/analyzer/SensitivityGrid.svelte` | component | transform / static table | `memo/MemoPrintout.svelte` (table + region) + `analyzer/SensitivityPanel.svelte` (table, ROWS/fmt, notAvailable) | role |
| `analyzer/load-grid.ts` | utility | lazy import | `analyzer/load-slider.ts` | exact |
| `analyzer/grid-copy.ts` + `grid-copy.test.ts` | config (copy) | n/a | `portfolio/copy.ts` + `portfolio/copy.test.ts` | exact |
| `analyzer/AnalyzerPage.svelte` (edit: mount disclosure shell) | component | request-response | `analyzer/SensitivityPanel.svelte` shell (details/summary/ontoggle) | exact |
| `analyzer/SensitivityGrid.browser.test.ts` | test | n/a | `portfolio/PropertyDialog.browser.test.ts` | role |
| `portfolio/summary-model.ts` (+ test) | utility (view-model) | transform | `portfolio/portfolio-view.ts` | exact |
| `portfolio/summary-copy.ts` (+ test) | config (copy) | n/a | `portfolio/copy.ts` + `copy.test.ts` | exact |
| `portfolio/PortfolioSummary.svelte` (+ `.ssr.test.ts`) | component | transform | `memo/MemoPrintout.svelte`; test: `portfolio/totals-lease.ssr.test.ts` | role |
| `apps/web/src/routes/(print)/print/portfolio/+page.svelte` | route | request-response (read IndexedDB) | `routes/(print)/print/memo/+page.svelte` (+ `print/snapshot/` for `?id=sample`) | exact |
| `portfolio/LeaseEnds.svelte` (edit: `noDatesText` prop) | component | transform | itself (line 10-15, 27-29) | exact |
| `portfolio/PortfolioPage.svelte` (edit: Print summary link) | component | navigation | itself (header, lines 229-240) | exact |
| `portfolio/fixtures/large-sample-portfolio.ts` (25 props) | fixture | batch | `portfolio/fixtures/sample-portfolio.ts` | role |
| `apps/web/tests/e2e/investor/sensitivity-grid.spec.ts` | test (e2e) | n/a | `investor/sensitivity.spec.ts`, `investor/portfolio.spec.ts` (375px pattern) | role |
| `apps/web/tests/e2e/investor/portfolio-print.spec.ts` | test (e2e) | n/a | `investor/print.spec.ts`, `snapshot-print.spec.ts` | role |
| Route registration (7 places) | config | n/a | how `print/snapshot/` / `print/memo/` appear | exact |

## Pattern Assignments

### `packages/core/src/finance/sensitivity-grid.ts` (utility, transform)

**Analog:** `packages/core/src/finance/sensitivity.ts`

**Imports / header pattern** (lines 1-12): pure, `.js` suffixes, only core imports.
```typescript
import { analyze } from './analyze.js';
import { mulBps, MAX_CENTS } from './money.js';
import type { DealInputs, ExpenseLine } from './types.js';
```

**Core pattern** (lines 50-63, 65-90, 92-109): do NOT recompute anything. The identity guarantee is in `applySensitivity`:
```typescript
/** Same object back when nothing differs from the baseline (centre equals the saved result). */
export function applySensitivity(inputs: DealInputs, levers: Levers): DealInputs {
	...
	if (rent === null && rateMilli === null && vac === null) return inputs;
```
Step values and bounds come from `leverValueAt('rent'|'rate', baseline, index)` (rent: `baseline + mulBps(baseline, index*100)`; rate: `baseline + index*250`) and `leverBounds(lever, baseline)` -> `minIndex/maxIndex` (lines 97-109). Grid indices: rate step = index `2k` (500 milli = 0.5 pt), rent step = index `5j` (5%); keep a row/col only if its index is within `[minIndex, maxIndex]` (D-04).

**Below-line flags** use the analyzer's integer rules (lines 198-206), not rounded text:
```typescript
const cashFlowOk = (d) => { const cf = analyze(d).cashFlowMonthly; return cf !== null && cf >= 0; };
const dscrOk = (d) => { const a = analyze(d); return a.paymentMonthly !== null && a.paymentMonthly > 0 && a.noiMonthly >= a.paymentMonthly; };
```
Flag = `cashFlowMonthly < 0`; DSCR flag = `paymentMonthly > 0 && noiMonthly < paymentMonthly`. Cash-on-cash: no flag.

**Availability gate** (lines 281-300): call `leverAvailability(inputs)`; require `rent.ok && rate.ok`, otherwise return the reason code (UI maps via existing `disabledReason()` in `sensitivity-format.ts`).

**Pitfall carried from research:** `leverBaselines.rateMilli = Math.round(annualRatePct*1000)`; the centre cell must be the `k===0 && j===0` call result (same `inputs` object back), never rebuilt. Test with a >3-decimal rate.

Export the new function and types from `packages/core/src/finance/index.ts` (the same place `applySensitivity`, `leverBounds` are exported).

---

### `analyzer/load-grid.ts` (utility, lazy import)

**Analog:** `apps/web/src/lib/features/investor/analyzer/load-slider.ts` (whole file, lines 1-5)
```typescript
// The only dynamic import of the slider chunk (D-16). It sits in its own module so a test can count how
// many times the panel asks for it; the panel makes one attempt per page life.
export function loadSlider(): Promise<typeof import('#lib/components/ui/slider/index.js')> {
	return import('#lib/components/ui/slider/index.js');
}
```
Copy shape: `export function loadGrid(): Promise<typeof import('./SensitivityGrid.svelte')> { return import('./SensitivityGrid.svelte'); }`. The grid core function is a static import from `@tran/core/finance` inside `SensitivityGrid.svelte`, so it travels in the lazy chunk.

---

### `analyzer/AnalyzerPage.svelte` (edit) + disclosure shell (component)

**Analog:** `analyzer/SensitivityPanel.svelte`

**Mount point:** `AnalyzerPage.svelte` lines 672-686 (results column ends at 685; two-column wrapper closes at 686). Per UI-SPEC, add the new `<section data-rate-rent-grid ...>` AFTER the closing `</div>` of the two-column grid at line 686 (full width, `mt-8`), not inside `results-col`. Existing imports to extend: line 53 `import SensitivityPanel from './SensitivityPanel.svelte';`. Gate state is read from `s.dealId`, `s.unsaved`, `s.analysis`, `s.parsed.inputs` (never `sens.overrides`/`sens.adjusted`).

**Disclosure + one-attempt lazy load pattern** (SensitivityPanel lines 102-121, 207-225):
```svelte
let open = $state(false);
let loadRequested = false; // plain on purpose: one import attempt per page life (D-16)
function ontoggle(e: Event & { currentTarget: HTMLDetailsElement }) {
	open = e.currentTarget.open;
	if (!open) return;
	if (loadRequested) return;
	loadRequested = true;
	loadSlider().then((m) => (Slider = m.Slider)).catch(() => { sliderFailed = true; announce(SLIDER_FAILED); });
}
...
<section aria-labelledby="sens-title" class="sens rounded-lg border border-border bg-card">
	<details class="group" {ontoggle}>
		<summary class="flex min-h-11 cursor-pointer touch-manipulation items-center justify-between gap-2 rounded-lg px-4 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-6">
			<h2 id="sens-title" class="text-body font-semibold text-foreground">Test rent, rate and vacancy</h2>
			<ChevronDown class="size-4 shrink-0 text-muted-foreground group-open:rotate-180 motion-safe:transition-transform motion-safe:duration-150" aria-hidden="true" />
		</summary>
		<div class="grid gap-6 px-4 pb-4 sm:px-6 sm:pb-6"> ...
```
Imports for it (lines 7-16): `ChevronDown`, `CircleAlert` from `@lucide/svelte/icons/...`, `announce` from `#lib/components/a11y/announcer.svelte.js`. Gate-note/unavailable text: reuse `disabledReason` from `./sensitivity-format`. Drop the `.pinned` sticky `<style>` (not needed). Load failure line copy of lines 233-238 (`data-slider-failed` -> `data-grid-failed`).

---

### `analyzer/SensitivityGrid.svelte` (component, static table)

**Analogs:** `memo/MemoPrintout.svelte` (table/region classes), `analyzer/SensitivityPanel.svelte` (ROWS/format/null cells)

**Scroll region + table pattern** (MemoPrintout lines 29-38, 54-77):
```svelte
const TH = 'border-b border-foreground px-2 py-2 text-left text-label font-semibold';
const SCROLL = 'overflow-x-auto rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring print:overflow-visible';
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div role="region" tabindex="0" aria-labelledby="report-figures" class="mt-2 {SCROLL}">
	<table class="w-full border-collapse text-base leading-[1.4]">
		<thead><tr><th scope="col" class={TH}>Metric</th> ...</tr></thead>
		<tbody>{#each ... <tr><th scope="row" class="{TD} text-left font-semibold">...</th><td class={TD_NUM}>...</td></tr>
```
Keep the `svelte-ignore a11y_no_noninteractive_tabindex` comment (lint). Grid specifics (sticky rate column `sticky left-0 z-10 bg-card`, saved cell `outline-2 -outline-offset-2 outline-foreground`) come from 28-UI-SPEC "Table"; Tailwind classes only, no inline `style=` (hash CSP).

**Formatters and null cell** (SensitivityPanel lines 11, 46-52, 68-93, 202-205):
```typescript
import { NOT_AVAILABLE, pct, ratio, usd } from '@tran/core/format';
// cashFlow: usd; coc: (v) => pct(v, 1); dscr: (v) => ratio(v, 2)
```
```svelte
{#snippet notAvailable(reason: string)}
	<span aria-hidden="true">{NOT_AVAILABLE}</span><span class="sr-only">Not available</span>
```
Reason words map: `REASON` record at lines 46-52 (`Record<NullReason, string>`); UI-SPEC wants them lowercase ("no cash invested") - derive with `.toLowerCase()` or export the map from a shared module rather than duplicating.

**Announce on metric change:** `announce(...)` once (SensitivityPanel line 119 usage); table is not a live region.

**Picker:** native radio chip pattern from `AnalyzerPage.svelte` "How you're paying" (grep `name=` radios there; UI-SPEC section "Metric picker" gives the exact classes).

---

### `analyzer/grid-copy.ts`, `portfolio/summary-copy.ts` and their tests (config/copy)

**Analog:** `portfolio/copy.ts` + `portfolio/copy.test.ts`

Copy tests pattern (copy.test.ts lines 84-177): a `SAMPLES: Record<string, unknown[][]>` with one sample-call entry per exported builder (sweep throws when a builder lacks one), a `collect()` walker, then:
```typescript
import { checkAdviceLanguage } from '@tran/core/finance';
const BANNED_FRAGMENTS = [/market\s+value/i, /\bapprais\w*/i, /\bshould\b/i, /\brisk\w*/i, /\bsafe\w*/i, /\bprofit\w*/i, /\bloss(?:es)?\b/i, /\btenants?\b/i, /\bguarant\w*/i, /good\s+deal/i];
test('checkAdviceLanguage finds nothing in any string', () => {
	const found = strings.flatMap((s) => checkAdviceLanguage(s).map((f) => `${s} -> ${f.phrase}`));
	expect(found).toEqual([]);
});
```
Plus the `{@html}` ban sweep over `.svelte` files in the folder (lines 179-187); do the same for `analyzer/` only if you add a new test there (note: `analyzer/` has many svelte files, scope the check to the new files). Banned fragments live in the TEST file only. UI-SPEC copy contract strings go verbatim into the two modules; the UI-SPEC avoids "return"/"profit"/"best"/"worth" so these pass.

---

### `portfolio/summary-model.ts` (utility, transform)

**Analog:** `portfolio/portfolio-view.ts`

**Imports and style** (lines 1-15): pure module, imports from `@tran/core/finance`, `./copy`, `./schema`; no Svelte, no Dexie.
```typescript
import { daysBetween, leaseEnds, ownedFigures, portfolioTotals, type LeaseEnd, type OwnedFigures, type PortfolioTotals } from '@tran/core/finance';
export type ViewProperty = PortfolioData & { id: string; updatedAt?: string };
export interface CardView { property: ViewProperty; figures: OwnedFigures; occupancyPct: number; ... }
export interface PortfolioViewModel { cards: CardView[]; totals: PortfolioTotals; leaseEnds: LeaseEnd[]; anyDatesEntered: boolean; }
export function buildPortfolioView(properties: readonly ViewProperty[], today: string): PortfolioViewModel
```
**Core pattern:** call `buildPortfolioView(props, today)` and map `cards` to rows (`figures.rentMonthly`, `expensesMonthly`, `cashFlowMonthly`, `loanBalanceCents`, `equityCents` per UI-SPEC; confirm exact `OwnedFigures` field names from `packages/core/src/finance/portfolio.ts` before writing). Do not re-derive any number.
**Label map (single source):** `labelFor(i, hide) => hide ? \`Property ${i+1}\` : (property.address || property.name)`. Lease list: map `leaseEnds[].propertyId` -> the same label by id (`LeaseEnd.propertyName` is overwritten). Hidden mode must drop BOTH `name` and `address`; never include `notes`.
**Last entered date:** `updatedAt` formatted with the existing day-month-year helper used by `copy.enteredText` (`copy.test.ts` line 40: `'entered 12 Dec 2026'`); locate the formatter in `portfolio/dates.ts` / `copy.ts` and reuse it; omit for sample rows (`updatedAt` undefined).

---

### `apps/web/src/routes/(print)/print/portfolio/+page.svelte` (route, request-response)

**Analog:** `apps/web/src/routes/(print)/print/memo/+page.svelte`

**Imports pattern** (lines 7-17, 15-16):
```typescript
import { onMount, tick } from 'svelte';
import { resolve } from '$app/paths';
import { buttonVariants } from '#lib/components/ui/button/index.js';
import NotFoundPanel from '#lib/features/shared/NotFoundPanel.svelte';
import PrintReport from '#lib/features/shared/print/PrintReport.svelte';
```
Add: `listProperties` from `#lib/features/investor/portfolio/portfolioRepo.ts`, `buildSampleProperties` from `.../fixtures/sample-portfolio`, `localToday` from `.../dates`, `buildPortfolioView` and the new `summary-model`.

**State/printNow/focus pattern** (lines 33-39, 71-74, 107-109): `type View = 'hydrating' | 'not-found' | 'ready'` (+ `'error'` for read failure), `const preparedAt = new Date();`
```typescript
async function printNow(): Promise<void> { await document.fonts.ready; window.print(); }
...
view = 'ready';
await tick();
document.querySelector<HTMLButtonElement>('[data-print-button]')?.focus();
```
**Sample selection** (snapshot route lines 90-95 uses `id === 'sample'`; here use the flag): `const sample = new URL(location.href).searchParams.get('sample') === '1'` read inside `onMount`; `sample ? buildSampleProperties(localToday()) : await listProperties()`; if real list is empty and not sample -> `view = 'not-found'`. Wrap read in try/catch -> `view = 'error'`. Sample banner is derived from the rows actually rendered (`sample` prop of `PrintReport`). Do not import `lib/data` (see `apps/web/src/lib/features/studio/boundaries.test.ts` line 33 for the guard pattern to copy).

**Render pattern** (lines 125-145):
```svelte
<PrintReport title="..." subtitle=... {preparedAt} sample={...} sampleSentence=... provenance={...}
	disclaimer={PRINT_DISCLAIMER} disclaimerFull={PRINT_DISCLAIMER_FULL}
	{backHref} backLabel="Back to portfolio" onprint={printNow}>
	...children...
</PrintReport>
```
`PrintReport` props (lines 40-59): `title, subtitle?, preparedAt, sample, sampleSentence?, provenance, disclaimer, disclaimerFull, backHref, backLabel, onprint?, children`. Reuse `PRINT_DISCLAIMER` wording from `memo/print-model.ts` (re-export or duplicate in `summary-copy.ts`; UI-SPEC gives exact strings).

**Non-ready views** (lines 146-195): copy the toolbar-then-`h1`-then-`NotFoundPanel` structure verbatim, including the two `eslint-disable svelte/no-navigation-without-resolve` comments around `href={backHref}`, and the blocked-panel anatomy (`flex gap-3 rounded-md bg-surface p-4` + `CircleAlert`) for `data-summary-error`. `document.title = ...` set after data load (memo line 101): `Portfolio summary - YYYY-MM-DD`, never an address.

**svelte:head** (lines 117-123): `<title>` and `<meta name="description">` per UI-SPEC.

---

### `portfolio/PortfolioSummary.svelte` (component) + `PortfolioSummary.ssr.test.ts`

**Analog:** `memo/MemoPrintout.svelte` (table with `TH/TD/TD_NUM/SCROLL` constants, `print:overflow-visible`, `section aria-labelledby` + `h2`) and `portfolio/totals-lease.ssr.test.ts` for the SSR test style (read it before writing the test; not read in this pass).

Totals: reuse `TotalsStrip.svelte` unedited inside `<div class="summary-totals print-keep">`; scoped unlayered rule for shadow removal goes in a component `<style>` (the Tailwind `print:` layer loses to unlayered `print.css`, STATE 09-18). Hide-addresses checkbox in a `data-print-hidden ... print:hidden` box as local `$state`, `announce()` from `#lib/features/shared/data/platform-ui.ts` (PortfolioPage line 10 import).

---

### `portfolio/LeaseEnds.svelte` (edit) and `portfolio/PortfolioPage.svelte` (edit)

**LeaseEnds:** `Props` at line 10-15 is `{ items, anyDatesEntered }`; line 29 uses `c.LEASE_EMPTY_NO_DATES`. Add optional `noDatesText?: string` defaulting to that constant; row name stays `c.leaseRowName(item.propertyName, item.label)` (line 42), so the route passes items with `propertyName` replaced by the label map.

**PortfolioPage header** (lines 229-240): the header group is `<div class="flex flex-wrap items-start justify-between gap-4">` containing `h1` then `{#if visible.state !== 'loading'}<Button data-add-property ...>`. Wrap the button and the new link in one `flex flex-wrap gap-2` div. Link per UI-SPEC: `<a data-print-summary href=... class={buttonVariants({ variant: 'outline' })}>` with `Printer` icon; show for `visible.state === 'real' || 'sample'`; append `?sample=1` only for `'sample'`. Wrap href with `resolve('print/portfolio/')` and use the same `eslint-disable svelte/no-navigation-without-resolve` comment as memo route if lint requires it (see memo page lines 151-153, memo link at `AnalyzerPage.svelte` ~line 378 for the `resolve()+query` template: `` `${resolve('investor/memo/')}?id=${encodeURIComponent(s.dealId)}` ``).

---

### `portfolio/fixtures/large-sample-portfolio.ts` (fixture, batch)

**Analog:** `portfolio/fixtures/sample-portfolio.ts` (lines 1-60): fully synthetic, no emails/phones/people names (real-data guard scans `fixtures/`), `PortfolioData & { id: string }`, `unitId(n)` helper, `expenses(tax, insurance)` helper, dates derived from `today` with `addDays` from `@tran/core/crm`. Generate N properties from a function (e.g. `buildLargeSampleProperties(today, 25)`) with invented street names; reuse the two helpers by copying or by exporting them from `sample-portfolio.ts`.

---

### E2E specs

- **`sensitivity-grid.spec.ts`:** analog `apps/web/tests/e2e/investor/sensitivity.spec.ts` (line ~120: no IndexedDB writes assertion pattern) and `investor/portfolio.spec.ts` lines ~619-720 (375px: `document.documentElement.scrollWidth <= innerWidth`, axe via `expectNoAxeViolations`).
- **`portfolio-print.spec.ts`:** analogs `investor/print.spec.ts` (toolbar hidden in print media, `stubPrint`/`printCount`, `[data-print-important]` last) and `tests/e2e/snapshot-print.spec.ts` (print-media emulation, `openReady(page, 'print/snapshot/?id=sample')` at line 186 -> `openReady(page, 'print/portfolio/?sample=1')`). Zero-network assertion: `portfolio.spec.ts` ~423-455.

## Shared Patterns

### Registration of the new print route (pinned by tests; each is a one-line edit)
Mirror the existing `print/snapshot/` entries:

| File | Existing entry to copy |
|---|---|
| `apps/web/tests/e2e/routes.ts` line 100 | `PRINT_ROUTES = [PRINT, 'print/memo/', PRINT_SNAPSHOT] as const` -> add `'print/portfolio/'` |
| `scripts/assert-csp.mjs` lines ~62, 78 | `'print/snapshot/index.html'` -> add `'print/portfolio/index.html'`; update `scripts/assert-csp.test.ts` (~445, 474) counts |
| `apps/web/kit.options.js` lines 40, 49 | `'/print/snapshot/'` -> add `'/print/portfolio/'` |
| `README.md` lines 226-227 | Routes table row: `` | `/print/portfolio/` | Chrome-free portfolio summary printout (`?sample=1` for sample data), print or save as PDF | `` |
| `apps/web/src/lib/seo/paths.test.ts` line 13 | `['/(print)/print/snapshot', '/print/snapshot/']` -> add portfolio pair; also check `seo/sitemap.test.ts` line 24 list |
| `scripts/lib/banned-terms-rules.mjs` `INVESTOR_SCOPES` (line 93-99; snapshot at 146 is a different list) | add `'apps/web/src/routes/(print)/print/portfolio/'`; pin in `scripts/banned-terms.test.ts` (~369, 395) |
| `apps/web/tests/e2e/disclaimers.spec.ts` lines ~85, 103 | add a row for `print/portfolio/?sample=1` |
| `apps/web/tests/e2e/investor/routes.spec.ts` lines 77, 82 | the `print/memo/` entries (h1 + title map and sorted route list) - add portfolio if the spec enumerates print routes |

### Print shell behaviours already provided (do not rebuild)
**Source:** `apps/web/src/lib/features/shared/print/PrintReport.svelte` + `print.css`: toolbar with `[data-print-button]`, prepared-on line, `[data-print-disclaimer-short]` on top, `[data-print-important]` last, `Sample data` chip when `sample` true; global `tr { break-inside: avoid }`, `thead { display: table-header-group }`, `.print-keep { break-inside: avoid }`, `h1-h3 { break-after: avoid }`. Wide tables: `print:overflow-visible` (MemoPrintout line 38).

### Advice-language guard
**Source:** `portfolio/copy.test.ts` lines 146-177 (above). Apply to both new copy modules.

### Accessibility
Region wrapper with `role="region" tabindex="0" aria-labelledby` + `svelte-ignore a11y_no_noninteractive_tabindex` (MemoPrintout 56-57); `scope` on both axes; icon `aria-hidden` plus visible text; announce via `announce()` only.

## No Analog Found

| File / concern | Role | Reason |
|---|---|---|
| Per-row page-split proof (PDF page-count budget, computed `break-inside` assertions, planted-failure control) | test | Existing specs only check page counts and toolbar hiding; no per-row split assertion exists. Follow RESEARCH Pitfall 7 plan (a)-(d). |
| Sticky pinned first column in a scroll region | component | No existing table pins a column; use UI-SPEC classes (`sticky left-0 z-10 bg-card`). |
| 25-row large fixture generator | fixture | Only the 3-property sample exists; extend per the fixture section above. |
| Budget measurement of `/investor/analyze/` | gate | `scripts/assert-budget.mjs` `HARD` list does not include it (RESEARCH Open Question 1); plan a before/after `initialJs()` measurement, do not add the route to `HARD`. |

## Metadata

**Analog search scope:** `packages/core/src/finance/`, `apps/web/src/lib/features/investor/{analyzer,portfolio,memo}/`, `apps/web/src/lib/features/shared/print/`, `apps/web/src/routes/(print)/`, route-registration files via repo-wide grep for `print/memo|print/snapshot`.
**Files read in full or in part:** sensitivity.ts, memo print route, snapshot print route (first 110 lines), MemoPrintout.svelte, SensitivityPanel.svelte, load-slider.ts, portfolio-view.ts, copy.test.ts, sample-portfolio.ts (first 70), AnalyzerPage.svelte (660-695 + grep), PortfolioPage.svelte (grep + 228-264), LeaseEnds.svelte (grep), PrintReport.svelte (prop grep), banned-terms-rules.mjs (88-99).
**Not read (check before writing the matching file):** `packages/core/src/finance/portfolio.ts` (`OwnedFigures` field names), `portfolio/dates.ts`, `portfolio/TotalsStrip.svelte` props, `portfolio/totals-lease.ssr.test.ts`, `tests/e2e/investor/print.spec.ts`.
**Pattern extraction date:** 2026-12-21
