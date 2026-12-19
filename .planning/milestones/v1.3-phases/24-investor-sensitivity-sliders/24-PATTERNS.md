# Phase 24: Investor Sensitivity Sliders - Pattern Map

**Mapped:** 2026-12-13
**Files analyzed:** 16 (10 new, 6 modified)
**Analogs found:** 15 / 16

All paths are relative to `C:\Users\Mkaru\Documents\Hello_World\hugginface_profile\Websites\Tran\tran_real_estate`. Core = `packages/core/src/finance`, Web = `apps/web/src/lib/features/investor/analyzer`.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `Core/sensitivity.ts` (new) | utility (pure finance) | transform | `Core/analyze.ts` + `Core/parse.ts` | role-match |
| `Core/sensitivity.test.ts` (new) | test | transform | `Core/properties.test.ts` + `Core/reference-cases.test.ts` | exact |
| `Core/index.ts` (mod) | config (barrel) | n/a | itself, line 8 | exact |
| `Web/sensitivity-state.svelte.ts` (new) | store (runes class) | event-driven (derived state) | `Web/analyzer-page.svelte.ts` | exact |
| `Web/sensitivity-state.svelte.test.ts` (new) | test (node project) | request-response | `Web/analyzer-page.svelte.test.ts` | exact |
| `Web/SensitivityPanel.svelte` (new) | component | request-response (render + actions) | `Web/ResultsPanel.svelte` (table/dl/details) + `features/shared/affordability/AffordabilityResult.svelte` (lazy slider) | role-match |
| `Web/SensitivityLever.svelte` (new) | component | event-driven | `AffordabilityResult.svelte` lines 155-199 + `Web/PercentInput.svelte` | role-match |
| `Web/SensitivityUndo.svelte` (new) | component | event-driven | `features/agent/ui/UndoStatus.svelte` (copy) | exact |
| `Web/SensitivityPanel.browser.test.ts` (new) | test (browser) | event-driven | `features/shared/affordability/AffordabilityResult.browser.test.ts` + `Web/ExpenseLines.browser.test.ts` | exact |
| `Web/testing/SensitivityHarness.svelte` (new, optional) | test harness | n/a | `Web/testing/ExpenseLinesHarness.svelte` | exact |
| `apps/web/tests/e2e/investor/sensitivity.spec.ts` (new) | test (E2E + axe) | request-response | `tests/e2e/investor/analyze.spec.ts` + `tests/e2e/renter-affordability.spec.ts` | exact |
| `Web/AnalyzerPage.svelte` (mod) | component | request-response | itself (lines 36-112, 424-432) | exact |
| `Web/ResultsPanel.svelte` (mod) | component | n/a | itself (lines 194-200, 367-377) | exact |
| `Web/analyzer-page.svelte.ts` (mod, only if reset hook is added in `load()`) | store | n/a | itself (lines 64-71) | exact |
| `scripts/assert-budget.mjs` call snippet (task 1, no file edit) | script | batch | `scripts/assert-budget.mjs` `initialJs`/`initialCss` | exact |
| `Web/sensitivity-format.ts` (optional: change labels, aria-valuetext, diff text) | utility | transform | `Core format` (`usd`, `pct`, `ratio`, `pctTrim`, `rateLabel`) used as in `ResultsPanel.svelte` lines 80-101 | role-match |

## Pattern Assignments

### `packages/core/src/finance/sensitivity.ts` (utility, transform)

**Analog:** `packages/core/src/finance/analyze.ts` (header and import conventions) and `parse.ts` (integer-thousandths rate conversion). No existing solver or override module, so the logic comes from RESEARCH "Code Examples"; copy only the conventions below.

**Header + imports pattern** (analyze.ts lines 1-23): a block comment stating the money and rounding rules, `.js` import specifiers, type-only imports, no float money.
```typescript
import { monthlyPayment } from './amortization.js';
import { lineMonthlyCents, type LineContext } from './expenses.js';
import { mulBps } from './money.js';
import type { DealAnalysis, DealInputs, MissingInput } from './types.js';
```
Use: `import { analyze } from './analyze.js'; import { mulBps, MAX_CENTS } from './money.js'; import type { DealInputs } from './types.js';`

**Rate unit rule** (parse.ts lines 77-83): the rate double must equal `thousandths / 1000`, one division.
```typescript
export function parseRateInput(s: string): ParseResult<number> {
	const r = parsePercentLike(s, 3);
	...
	if (r > 25_000) return fail('out-of-range');
	return ok(r / 1000);
}
```
`applySensitivity` must use `rateMilli / 1000` (same expression) and return the SAME `inputs` object when all overrides are null (RESEARCH "applySensitivity" sketch lines 348-368).

**Predicates for the solvers** (analyze.ts lines 56, 67-78, 91-94): `cashFlowMonthly = noiMonthly - paymentMonthly`; `dscr = noiAnnual / (paymentMonthly*12)`. Use the integer compare `a.noiMonthly >= a.paymentMonthly` for DSCR (not float `dscr >= 1`), with `paymentMonthly > 0`. Vacancy lines are the `kind === 'vacancy'` line (analyze.ts lines 34-36); only replace `unit === 'pct'` ones.

**Bounds:** rate 0..25000 milli (parse.ts line 81), vacancy 0..10000 bps, rent `[0, MAX_CENTS - otherIncomeCents]`.

**Error handling:** none thrown; no-solution cases return a tagged reason (see UI-SPEC "No-break-even reasons" table) rather than null or NaN. Property (1) in properties.test.ts requires everything finite.

---

### `packages/core/src/finance/sensitivity.test.ts` (test, transform)

**Analog A:** `reference-cases.test.ts` (lines 1-33) for the nine-case loop; **Analog B:** `properties.test.ts` for fast-check shape.

**Imports + runs** (properties.test.ts lines 3-11):
```typescript
import fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { analyze } from './analyze.js';
import { centsArb, dealArb, financingArb } from './arbitraries.js';
import { validateDealInputs } from './expenses.js';
const RUNS = { numRuns: 500 };
```
**Percent-line cap helper to copy** (properties.test.ts lines 20-27, `capPercentLines`; copy it locally, it is not exported). Needed for the rent crossing property (see test 4, line 85, `capPercentLines(raw.expenses, 6000)`).

**Centre-equality over nine cases** (reference-cases.test.ts lines 3-12):
```typescript
import { REFERENCE_CASES } from './reference-cases.js';
test.each(REFERENCE_CASES)('$id. $title', ({ inputs }) => {
	expect(applySensitivity(inputs, {})).toBe(inputs);              // identity
	expect(analyze(applySensitivity(inputs, { rentCents: inputs.rentCents }))).toEqual(analyze(inputs)); // override == baseline normalised to null by caller
});
```
**Property test shape** (properties.test.ts lines 82-92): `fc.assert(fc.property(dealArb, ..., (d) => { ... }), RUNS)`. Add: crossing properties (`g(x)` and `!g(x-1)` for rent; `g(x)` and `!g(x+1)` for vacancy/rate), `ceilDollar(rentBE)` still satisfies `g`, rent@DSCR=1 equals rent@CF=0 when a loan exists, all outputs finite (`allFinite` from lines 14-18).

---

### `packages/core/src/finance/index.ts` (barrel, modify)

**Pattern** (lines 2-17): one `export * from './x.js';` per module. Add `export * from './sensitivity.js';` after line 8 (`analyze.js`). `arbitraries.ts` stays out of the barrel (fast-check is dev-only).

---

### `apps/web/src/lib/features/investor/analyzer/sensitivity-state.svelte.ts` (store, derived state)

**Analog:** `analyzer-page.svelte.ts`

**Header + import pattern** (lines 1-19): header comment states runes-only, no data gateway or port import. Core imports from `@tran/core/finance`; local imports relative without extension (`'./form-model'`).
```typescript
import { analyze, type DealAnalysis } from '@tran/core/finance';
import { defaultForm, inputsToForm, parseForm, type AnalyzerForm, ... } from './form-model';
```
Do NOT import `#lib/data/*` or `investor-port` (analyzer-page.svelte.test.ts line 10 scans for it, lines 69-72).

**Runes class pattern** (lines 21-47): `$state` fields, `readonly x = $derived(...)`. Build the tagged overrides here (RESEARCH "Baseline-tagged effective override", no `$effect`).
```typescript
readonly parsed: ParsedForm = $derived(parseForm(this.form));
readonly analysis: DealAnalysis | null = $derived(
	this.parsed.ready && this.parsed.inputs ? analyze(this.parsed.inputs) : null
);
```
Take the page state (or its `parsed`) as a constructor argument; derive per-lever PRIMITIVES (`rentCents`, `Math.round(rate*1000)`, vacancy bps) as separate `$derived` values so Mutation A (whole-object dependency) is detectable.

**Apply to form** (RESEARCH Q5, steps 1-5): writes `s.form.rent = centsToText(c)`, `s.form.rate = String(rateMilli/1000)`, vacancy line `amount = bpsToText(bps)`; `s.sources = markEdited(s.sources, 'rent')` (autofill.ts lines 143-147). Helpers `centsToText`/`bpsToText` are in form-model.ts lines 191-205.

**Isolation rule:** nothing in `draft()` (analyzer-page.svelte.ts lines 108-116), `dealSnapshot`, `formToDealData` may reference this class. `startAutosave` (lines 119-125) is the only `$effect` and tracks only `this.draft()`.

**Reset hook:** `AnalyzerPageState.load()` (lines 64-71) is the single choke point for sample, clear, restore, open (`loadDraft` and `openDeal` call `load`; `reset` calls `load`). Either call `sensitivity.reset()` from the page-level callers (`trySample`, `clearAnalysis`, `open`) or add one line to `load()`; tag self-healing covers baseline changes either way.

---

### `apps/web/src/lib/features/investor/analyzer/sensitivity-state.svelte.test.ts` (test, node project)

**Analog:** `analyzer-page.svelte.test.ts`

**Imports + setup** (lines 3-12):
```typescript
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { REFERENCE_CASES } from '@tran/core/finance';
import { AnalyzerPageState } from './analyzer-page.svelte';
import { sampleDealCopy } from './sample-deal';
const A = REFERENCE_CASES.find((c) => c.id === 'A')!;
```
**Drive state by assigning form strings** (lines 15-27): `s.load(sampleDealCopy().form)`, `s.form.rent = '2,100'`; read `s.analysis`, `s.snapshot`, `s.unsaved`, `JSON.stringify(s.draft())`. Effects do not run in this project (comment lines 57-58), so D-12 tag logic must be effect-free.
**Source-scan test** (lines 69-72): `readFileSync(new URL('./analyzer-page.svelte.ts', import.meta.url), 'utf8')` and assert it does not match the sensitivity module, to prove isolation.
**Mutation tests** A/B/C/D: record as explicit task steps (RESEARCH "Mutation tests to run").

---

### `apps/web/src/lib/features/investor/analyzer/SensitivityPanel.svelte` (component)

**Analog 1:** `ResultsPanel.svelte` (header comment, Cell/reason handling, `<details>`, `<dl>` rows). **Analog 2:** `features/shared/affordability/AffordabilityResult.svelte` (lazy slider).

**Imports pattern** (ResultsPanel.svelte lines 7-20, AnalyzerPage.svelte lines 17-31):
```typescript
import ChevronDown from '@lucide/svelte/icons/chevron-down';
import CircleAlert from '@lucide/svelte/icons/circle-alert';
import { NOT_AVAILABLE, pct, ratio, usd } from '@tran/core/format';
import { announce, Button } from '#lib/features/shared/data/platform-ui.ts';
```
(`announce` can also come from `#lib/components/a11y/announcer.svelte.js`, as in AffordabilityCalculator.svelte line 6.) Do not import from `features/agent/*` (lint boundary).

**Lazy slider once-only guard** (AffordabilityResult.svelte lines 15, 36-45) copy exactly, but trigger on first `<details>` open (`ontoggle`) instead of `result !== null`:
```typescript
import type { Slider as SliderComponent } from '#lib/components/ui/slider/index.js';
let Slider = $state<typeof SliderComponent | null>(null);
let sliderFailed = $state(false);
let sliderRequested = false; // plain on purpose: one attempt per lifetime
$effect(() => {
	if (result === null || sliderRequested) return;
	sliderRequested = true;
	import('#lib/components/ui/slider/index.js')
		.then((m) => (Slider = m.Slider))
		.catch(() => (sliderFailed = true));
});
```
Render branches (lines 184-199): `{#if Slider}<Slider .../>{:else if !sliderFailed}<div class="h-11" aria-hidden="true"></div>{/if}`.

**Slider props with ARIA pass-through** (lines 185-196): `type="single"`, `bind:value={() => idx, (v: number) => set(v)}`, `min`, `max`, `step`, `thumbProps={{ 'aria-label' / 'aria-labelledby', 'aria-valuetext', 'aria-describedby' }}`. UI-SPEC says `aria-label` (NumericField label has no id). Add `onValueCommit` for announcements and `disabled` for disabled levers.

**Cell / not-available pattern** (ResultsPanel.svelte lines 52-73, 185-192): reuse `REASON` copy (`'No loan'`, `'Needs interest rate'`...) and the `notAvailable` snippet (`<span aria-hidden="true">{NOT_AVAILABLE}</span><span class="sr-only">Not available</span>`). Table rows follow the four metrics (cashFlow `usd`, capRate `pct(v,1)`, coc `pct(v,1)`, dscr `ratio(v,2)`) as at lines 80-95.

**`<details>` disclosure classes** (ResultsPanel.svelte lines 319-325), 44px row with focus ring:
```svelte
<details class="rounded-md border border-border">
	<summary class="flex min-h-11 cursor-pointer touch-manipulation items-center px-4 text-base leading-[1.6] font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
```
**Break-even `<dl>` rows** (lines 329-348): `flex flex-wrap justify-between gap-x-4 border-b border-border py-2 last:border-b-0`, `<dt class="text-base leading-[1.6] text-foreground">`, `<dd class="m-0 text-right ... tabular-nums">`.

**Buttons:** `Button` from platform-ui (AnalyzerPage.svelte lines 355-366: `<Button variant="outline" ...>`). `aria-disabled` pattern: UI-SPEC cites the exact class string used at `MemoPage.svelte` line 366; grep it there and copy verbatim. Press guard goes in the click handler.

**Not a live region:** ResultsPanel header comment lines 3-5. Announce only through `announce()`, debounced about 1 s (AffordabilityCalculator.svelte lines 71-76: `setTimeout(() => announce(message), ...)` in an `$effect` with cleanup `clearTimeout`).

**Empty state** (ResultsPanel lines 214-224): `rounded-md bg-surface p-4` row with the copy string from UI-SPEC.

---

### `apps/web/src/lib/features/investor/analyzer/SensitivityLever.svelte` (component)

**Analog:** `PercentInput.svelte` / `MoneyInput.svelte` (thin wrappers over `NumericField`) and `AffordabilityResult.svelte` slider block.

**Wrapper pattern** (PercentInput.svelte lines 3-22):
```svelte
type Props = Omit<ComponentProps<typeof NumericField>, 'kind' | 'hiddenUnit' | 'prefix' | 'suffix' | 'inputmode'>;
let { value = $bindable(), ref = $bindable(null), ...rest }: Props = $props();
<NumericField bind:value bind:ref {...rest} kind="percent" hiddenUnit=", in percent" suffix="%" inputmode="decimal" />
```
Use `MoneyInput`/`PercentInput` with props `id="sens-rent"`, `label="What-if rent"`, `helper` (range), `chip` snippet (change label, rendered with `id={id}-chip` and linked by `aria-describedby`, NumericField lines 22-24, 51-53, 74), `onvalidate` (fires on blur after `formatOnBlur`, lines 55-58). Enter key: wrapper `onkeydown`, same commit as blur (UI-SPEC). Local `text = $state<string | null>(null)`; `bind:value={() => text ?? shown, (v) => (text = v)}` (RESEARCH Q8).

**Parsing typed text:** `parseMoneyInput`, `parsePercentInput`, `parseRateInput` (parse.ts lines 29, 64, 77) from `@tran/core/finance`; error results map to the "Not a number" note.

---

### `apps/web/src/lib/features/investor/analyzer/SensitivityUndo.svelte` (component)

**Analog:** `features/agent/ui/UndoStatus.svelte` (copy whole file, 30 lines, change nothing but the header comment).
```svelte
<script lang="ts">
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	let { message, onundo, id }: { message: string | null; onundo?: () => void; id?: string } = $props();
</script>
{#if message !== null}
	<p {id} tabindex="-1" data-undo-status class="inline-flex flex-wrap items-center gap-2 text-label text-foreground">
		<CircleCheck size={16} class="shrink-0 text-secondary" aria-hidden="true" />
		<span>{message}</span>
		{#if onundo}
			<button type="button" class="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center px-2 font-semibold text-foreground underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" onclick={onundo}>Undo</button>
		{/if}
	</p>
{/if}
```

---

### `apps/web/src/lib/features/investor/analyzer/SensitivityPanel.browser.test.ts` (test, browser)

**Analog:** `features/shared/affordability/AffordabilityResult.browser.test.ts` (failed lazy import) and `ExpenseLines.browser.test.ts` (harness + axe).

**Failed-import test** (AffordabilityResult.browser.test.ts lines 4-40):
```typescript
import { describe, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
vi.mock('#lib/components/ui/slider/index.js', () => { throw new Error('Failed to fetch dynamically imported module'); });
// window.addEventListener('unhandledrejection', ...) ; await render(...) ; expect(page.getByRole('slider').elements()).toHaveLength(0);
```
Note its comment (lines 3-4): the mocker caches a failed module, so the once-only count cannot be asserted via the failure case; Mutation C needs a separate mock factory with a counter in a different test file or `vi.resetModules`.
**Harness + axe** (ExpenseLines.browser.test.ts lines 1-24): `render(Harness, { props })` (awaited, Vitest 5), `import { axeViolations } from '#lib/testing/axe.ts'`, `userEvent` from `vitest/browser`.

---

### `apps/web/src/lib/features/investor/analyzer/testing/SensitivityHarness.svelte` (optional)

**Analog:** `testing/ExpenseLinesHarness.svelte` lines 1-40: `untrack(() => initial...)` to seed `$state`, derive `parseForm` and `analyze`, pass bound state to the component under test.

---

### `apps/web/tests/e2e/investor/sensitivity.spec.ts` (E2E + axe)

**Analog:** `analyze.spec.ts`

**Header + helpers** (lines 1-36):
```typescript
import type { Page } from '@playwright/test';
import { INVESTOR_TEST_OPTIONS, expect, expectNoAxeViolations, expectNoHorizontalScroll, test } from './helpers';
test.use(INVESTOR_TEST_OPTIONS);
async function openAnalyzer(page: Page, query = '') {
	await page.goto(`investor/analyze/${query}`);
	await expect(page.locator('#analyzer-form[data-restored="true"]')).toBeAttached();
}
const cashFlow = (page: Page) => page.locator('#results [data-metric="cashFlow"]');
async function trySample(page: Page) {
	await page.locator('#results').getByRole('button', { name: 'Try a sample deal' }).click();
	await expect(cashFlow(page)).toHaveText('$184');
}
```
**Autosave settle pattern** (lines 152-162): `await page.waitForTimeout(600)` after typing; badge read via `page.locator('[data-save-status]')` ("Unsaved changes").
**Zero-writes reads:** open the `tran` DB the way `tests/e2e/helpers/data.ts` does (lines 117-124):
```typescript
const db = await new Promise<IDBDatabase>((resolve, reject) => {
	const req = indexedDB.open('tran');
	req.onsuccess = () => resolve(req.result);
	req.onerror = () => reject(req.error);
});
```
Read the draft row `updatedAt` before and after (>1 s) slider interaction; optionally wrap `IDBObjectStore.prototype.put/add/delete` via `page.addInitScript`.
**Slider a11y** (existing): `apps/web/tests/e2e/renter-affordability.spec.ts` (role/name, `aria-valuetext`, ArrowRight, axe with slider focused). Run one project at a time with `--workers=2`.

---

### `apps/web/src/lib/features/investor/analyzer/AnalyzerPage.svelte` (modify)

**Mount point** (lines 424-432): grid `mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_384px]`; the form is the first child and `ResultsPanel` is rendered in the second column further down (find the `<ResultsPanel` usage after the form closes; `results` ref at line 69). Wrap per UI-SPEC: `<div class="min-w-0"><div class="results-col grid gap-6 p-1 -m-1"><ResultsPanel .../><SensitivityPanel .../></div></div>`. Put the sticky `@media (min-width:1024px) and (min-height:800px)` rule in a `<style>` block of this file (moved from ResultsPanel.svelte lines 367-377).

**Input handler for D-12 residual** (lines 103-112): extend `onFormInput`; it already maps `e.target.id`:
```typescript
function onFormInput(e: Event) {
	const id = (e.target as HTMLElement | null)?.id ?? '';
	...
	const key = SOURCE_KEYS[id];
```
Add `sens.clearFor(id)` for ids `rent`, `rate`, `expense-vacancy-amount`, and clear the Undo line on any form input (an event handler, not an effect). The panel sits OUTSIDE `<form id="analyzer-form" oninput={onFormInput}>`, so its own inputs never trigger this.

**Reset calls:** add `sens.reset()` to `trySample` (lines 206-214), `clearAnalysis` (261-273) and the `open()` branches (148-202), or in `AnalyzerPageState.load()`.

**Existing derived primitive to reuse** (lines 123-126): `rentCents = $derived.by(() => { const r = parseMoneyInput(s.form.rent); return r.ok ? r.value : null; })`.

---

### `apps/web/src/lib/features/investor/analyzer/ResultsPanel.svelte` (modify)

Per UI-SPEC: delete the `<style>` block (lines 367-377), update the comment at lines 194-195 (currently "while sticky the panel scrolls on its own") to say the results column scrolls and `tabindex="0"` stays so keyboard users can reach it; drop the `results` class on the `<section>` (line 200) only if nothing else references it. Markup, `id="results"`, copy unchanged. Note `ResultsPanel` is used only by `AnalyzerPage`.

---

## Shared Patterns

### Integer cents / basis points / thousandths (no floats)
**Source:** `packages/core/src/finance/parse.ts` lines 29-83, `analyze.ts` header lines 1-13
**Apply to:** `sensitivity.ts`, `sensitivity-state.svelte.ts`, `SensitivityLever.svelte`
Rate = `thousandths / 1000`; rent via `parseMoneyInput`; vacancy via `parsePercentInput` (bps); percent of cents via `mulBps` only.

### State isolation (D-17)
**Source:** `analyzer-page.svelte.ts` lines 107-125 (`draft()`, `startAutosave`)
**Apply to:** `sensitivity-state.svelte.ts`, `AnalyzerPage.svelte`
Everything persisted reads only `form`, `sources`, `estimates`. The sensitivity class is a separate object never referenced from `draft()`, `dealSnapshot`, `formToDealData` (AnalyzerPage.svelte lines 228-231).

### Lazy bits-ui slider with once-only guard
**Source:** `AffordabilityResult.svelte` lines 15, 36-45, 184-199
**Apply to:** `SensitivityPanel.svelte` / `SensitivityLever.svelte`
Static `import type` only; dynamic `import()` on first open; `.catch(() => sliderFailed = true)`; 44px `aria-hidden` placeholder while loading.

### Announce, debounced
**Source:** `features/shared/affordability/AffordabilityCalculator.svelte` lines 6, 71-76
**Apply to:** `SensitivityPanel.svelte`
`announce(message)` from the shared region after a settle timer; never make the results or table a live region.

### Metric display and not-available reasons
**Source:** `ResultsPanel.svelte` lines 52-101, 185-192
**Apply to:** `SensitivityPanel.svelte` table rows
Same labels (`usd`, `pct(v,1)`, `ratio(v,2)`), `NOT_AVAILABLE` plus sr-only "Not available", U+2212 minus from the format helpers, never red.

### Token-only classes and focus ring
**Source:** `ResultsPanel.svelte` lines 173-176 (`figure`, `muted`, `link` constants), 321
**Apply to:** all new `.svelte` files (`pnpm ui:guard` rejects raw colors; 4 type sizes `text-label`/`text-body`/`text-heading`/`text-display`; 2 weights)

### Test conventions
**Source:** `properties.test.ts` (`RUNS = { numRuns: 500 }`, `capPercentLines`), `analyzer-page.svelte.test.ts`, `AffordabilityResult.browser.test.ts`, `analyze.spec.ts`
Vitest 5: `await render()`, `toMatchTextContent` for contains, `toHaveTextContent` is exact; E2E one project at a time `--workers=2`.

## No Analog Found

| File / concern | Role | Data Flow | Reason |
|----------------|------|-----------|--------|
| Integer-bisection break-even solvers inside `sensitivity.ts` | utility | transform | No solver or search exists in `packages/core`; use RESEARCH "Integer bisection (shape)" and "Open question 2" table. Wrap `analyze()` only. |
| Toast with Undo | component | event-driven | `svelte-sonner` is not installed and no `ui/sonner` exists; D-21 replaces it with the copied `UndoStatus` line. |
| Sticky-bottom collapsed row (UI-SPEC "Collapsed row stays in view") | CSS behaviour | n/a | No existing `position: sticky; bottom: 0` pinned disclosure; write the scoped rule per UI-SPEC and verify with the owner UAT item. |

## Metadata

**Analog search scope:** `packages/core/src/finance`, `apps/web/src/lib/features/investor/analyzer`, `apps/web/src/lib/features/shared/affordability`, `apps/web/src/lib/features/agent/ui`, `apps/web/src/lib/components/ui/slider`, `apps/web/tests/e2e`
**Files scanned/read:** about 20
**Pattern extraction date:** 2026-12-13
