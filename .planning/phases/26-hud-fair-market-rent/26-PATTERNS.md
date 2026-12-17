# Phase 26: HUD Fair Market Rent - Pattern Map

**Mapped:** 2026-12-17
**Files analyzed:** 36 (14 new, 22 changed)
**Analogs found:** 34 / 36 (2 partial, no true gap; see "No Analog Found")
**Inputs read:** 26-CONTEXT.md (D-01 to D-23), 26-RESEARCH.md (all of it, incl. Q4 to Q9, Code Examples, Pitfalls, Validation).
**Line numbers** were read from HEAD 8a391016. Where a number is marked `~` it is within a few lines.

Repo conventions that apply to every new file (read from the code, not assumed):

- Web code imports through the `#lib` alias with explicit extensions for the barrel: `import { getDataRuntime } from '#lib/data/index.ts'`. Portal, shared and marketing code may import data ONLY through `#lib/data/index.ts` (`DATA_INTERNALS`, `eslint.config.js` ~28-39). Tests and `packages/core` use relative imports with `.js` specifiers inside `packages/core/src/markets` (`export * from './watched-zips.js'`).
- Core is pure, takes `now` as a parameter, never reads a clock. Web adapters take an injected `fetch` (`fetchImpl: typeof fetch = fetch`); Vitest bans real `fetch` (`scripts/no-network.test.ts`).
- Runtime validation at a trust boundary uses `import * as z from 'zod/mini'` (`apps/web/src/lib/features/shared/markets/watched-zip-record.ts:5`).
- Money: whole dollars through `usd(cents)` from `@tran/core/format` (`packages/core/src/format/base.ts` ~24): `usd(rent * 100)`.
- Static assets: `asset('data/hud-fmr/fmr.json')` from `$app/paths` (Kit 3 has no `base`). Vitest stub: `apps/web/src/lib/testing/app-paths.stub.ts` returns `/data/hud-fmr/fmr.json`.
- Test lanes: default is the parallel lane. Unit logic `*.test.ts` (node `web`/`core`/`scripts` projects), SSR tests `*.ssr.test.ts` or `*-ui.test.ts` (render via `svelte/server`, node project), component tests `*.browser.test.ts` (Chromium; `apps/web/vitest.browser.config.ts` include `src/**/*.browser.test.ts`). Anything that spawns a process goes in `tooling/vitest/lanes.ts` `SERIAL.scripts` with a measured reason.

## File Classification

### New files

| New file | Role | Data flow | Closest analog | Match |
|----------|------|-----------|----------------|-------|
| `packages/core/src/markets/fmr.ts` (+ `export * from './fmr.js'` in `markets/index.ts`) | utility (pure) | transform | `packages/core/src/markets/watched-zips.ts` | exact (role + style) |
| `packages/core/src/markets/fmr.test.ts` | test | transform | `packages/core/src/markets/watched-zips.test.ts` | exact |
| `apps/web/src/lib/data/hud/load.ts` | service (adapter) | request-response (fetch + memo) | `apps/web/src/lib/leads/web3forms-sink.ts` (injected fetch) + `watched-zip-record.ts` (zod/mini) | role-match (compose two) |
| `apps/web/src/lib/data/hud/sample.ts` | utility | file-I/O (dynamic import) | `apps/web/src/lib/data/fixtures/load.ts` | exact |
| `apps/web/src/lib/data/hud/load.test.ts` | test | request-response | `apps/web/src/lib/leads/web3forms-sink.test.ts` | exact |
| barrel export in `apps/web/src/lib/data/index.ts` | config (barrel) | n/a | existing lines in the same file (`export { SAMPLE_METROS } from './fixtures/sample-metros'`) | exact |
| `apps/web/src/lib/features/shared/fmr/FmrBenchmark.svelte` | component | request-response (async load, renders states) | `features/shared/data/ProvenanceChip.svelte` (tag) + `features/investor/analyzer/EstimateResult.svelte` 86-133 (`<details>`) + `features/renter/fair-rent/FairRentCheck.svelte` (card, sample chip) | role-match (compose three) |
| `apps/web/src/lib/features/shared/fmr/copy.ts` | utility (strings) | transform | `apps/web/src/lib/features/shared/data/copy/provenance.ts` (imported by ProvenanceChip) | role-match |
| `apps/web/src/lib/features/shared/fmr/fmr.ssr.test.ts` | test (SSR) | transform | `apps/web/src/lib/features/renter/fair-rent/fair-rent-ui.test.ts` + `shared/markets/markets-ui.ssr.test.ts` | exact |
| `apps/web/src/lib/features/shared/fmr/FmrBenchmark.browser.test.ts` | test (browser) | event-driven | `apps/web/src/lib/features/renter/fair-rent/FairRentCheck.browser.test.ts` | exact |
| `apps/web/static/data/hud-fmr/fmr.json` | data (committed) | file-I/O | `apps/web/src/lib/data/fixtures/metros.json` (shape/format only) | partial (real vs synthetic; see guard notes) |
| `apps/web/src/lib/data/fixtures/fmr.json` (synthetic) | data (generated) | file-I/O | `apps/web/src/lib/data/fixtures/metros.json` + `markets.json` | exact |
| `scripts/gen-hud-fmr.mjs` (+ `scripts/lib/hud-fmr-rules.mjs`) | utility (CLI generator) | batch / file-I/O | `scripts/gen-fixtures.mjs` (CLI, `--check`, `main(argv)` shape) + `scripts/lib/real-data-rules.mjs` (pure rules module) | exact for CLI shape |
| xlsx reading in `gen-hud-fmr.mjs` (no dependency) | utility | file-I/O | `scripts/assert-extension.mjs:264-287` `listZipEntries` (zip directory walk) + `apps/web/src/lib/seo/woff.server.ts:23` `inflateSync` | partial (see "No Analog Found") |
| `scripts/gen-hud-fmr.test.ts` | test | batch | `scripts/gen-fixtures.test.ts` (spawn `--check`, temp dir) + `scripts/extension-release-checks.test.ts:32-75` `makeZip` | exact |
| `docs/HUD-FMR-REFRESH.md` | doc | n/a | `docs/EXTENSION-INSTALL.md`, `docs/DEPLOY-CHECKLIST.md` | role-match |
| e2e spec for two placements (e.g. `apps/web/tests/e2e/hud-fmr.spec.ts`) | test (e2e) | request-response | `apps/web/tests/e2e/renter-fair-rent.spec.ts` (renter) + `apps/web/tests/e2e/investor/autofill.spec.ts` (analyzer) + `helpers/ai-mocks.ts:306` `countRequests` | exact |

### Changed files

| File | What changes | Analog / pinned by |
|------|--------------|--------------------|
| `eslint.config.js` | add `lib/data/hud/**` to fetch exemption; two message strings | self; `scripts/eslint-rules.test.ts` ~128-143 |
| `scripts/eslint-rules.test.ts` | adapter-folder `test.each` + two new controls | self |
| `apps/web/src/lib/precache-filter.ts` + `precache-filter.test.ts` | exclude `hud-fmr/` | self |
| `scripts/service-worker-guard.test.ts` | one `isPrecacheable` assertion | self (76-94) |
| `apps/web/tests/e2e/pwa.spec.ts` | one precache assertion | self (34-64) |
| `scripts/lib/banned-terms-rules.mjs` + `scripts/banned-terms.test.ts` | new `FMR_SCOPE` / `FMR_BANNED`, SCOPE entries | `STUDIO_SCOPE` / `STUDIO_BANNED` |
| `scripts/gen-fixtures.mjs`, `scripts/gen-fixtures.test.ts`, `apps/web/src/lib/data/fixtures/meta.json` (+ new `fmr.json`) | fixture registry | self |
| `scripts/fixtures-guard.test.ts` | no edit needed (loops `FIXTURE_FILES`) but must be re-run | self |
| `package.json` `fixtures:check` | chain second command | self (29) |
| `.github/workflows/ci.yml` + `scripts/workflow-gate.test.ts` | extra step + assertion | ci.yml:101; workflow-gate.test.ts ~370-376 |
| `README.md` row 100 | mention HUD | `readme.test.ts` pins row presence only |
| `.prettierignore` | add `apps/web/static/data/hud-fmr/` | self |
| `apps/web/src/lib/features/renter/fair-rent/FairRentCheck.svelte` | one `<FmrBenchmark>` block | self (39-43) |
| `apps/web/src/lib/features/renter/fair-rent/testing/FairRentHarness.svelte` + `FairRentCheck.browser.test.ts` | stub the load | self |
| `apps/web/src/lib/features/investor/analyzer/AnalyzerForm.svelte` | render in `incomeAutofill` snippet | self (34-40); slot at `AnalyzerPage.svelte:655` |
| `apps/web/src/lib/content/trust/claims.ts` + `scripts/trust-claims.test.ts` | "four" to "five" adapter folders | self |
| `apps/web/src/routes/(marketing)/legal/data-coverage/+page.svelte` | new section | `apps/web/tests/e2e/marketing.spec.ts:35-40,127` |
| `tooling/vitest/lanes.ts` | `SERIAL.scripts` entry for the generator test | self (`gen-fixtures.test.ts` row) |
| `apps/web/tests/e2e/renter-fair-rent.spec.ts` | extend; `JUDGMENT` regex stays | self line 26 |
| e2e sweeps (`renter-demo-credible.spec.ts`, `investor/sweep.spec.ts`, `a11y*.spec.ts`) | re-run; sample chip rule | `sample-chip-check.ts` |

## Pairs and groups that must change in ONE commit

These are pinned against each other. Planner: one task, one commit each.

1. **Fetch allowlist trio.** `eslint.config.js` (add `${WEB}/lib/data/hud/**`) + `scripts/trust-claims.test.ts:75-79` (`toHaveLength(4)` to 5, `/four adapter folders/` to five) + `apps/web/src/lib/content/trust/claims.ts:26` ("four adapter folders (RentCast, AI providers, lead forms and the usage counter)" to five, add the HUD benchmark file) + `scripts/eslint-rules.test.ts` (new folder case). The trust test regex-scans `eslint.config.js` for the `files: [...] rules: { 'no-restricted-syntax': 'off' }` block, so the list shape must stay exactly that.
2. **Fixture registry set.** `scripts/gen-fixtures.mjs` `FIXTURE_FILES` (+ `fmr.json` data and `meta.json` `counts.fmrAreas`) + regenerated `apps/web/src/lib/data/fixtures/fmr.json` and `meta.json` + `scripts/gen-fixtures.test.ts` (name list at ~47-56, stdout string `Fixtures match generator output (6 files)` at ~65 becomes 7, count block ~96-105). `--check` fails on any byte drift, so the generator, the committed files and the pinned test land together. `fixtures-guard.test.ts` loops `FIXTURE_FILES` and needs no edit but its plant cases run against the new file (see Pattern notes).
3. **Precache exclusion.** `lib/precache-filter.ts` + `lib/precache-filter.test.ts` + `scripts/service-worker-guard.test.ts` (76-94 block) + `apps/web/tests/e2e/pwa.spec.ts` assertion. The SW file itself is not touched (its `FORBIDDEN` list bans `https://` strings).
4. **Banned-terms scope.** `scripts/lib/banned-terms-rules.mjs` (new `FMR_SCOPE`, `FMR_BANNED`, `SCOPED_LISTS` entry, `SCOPE` entries) + `scripts/banned-terms.test.ts` (new section modelled on the STUDIO block ~470-600 plus a non-vacuity case). Existing pins (`RENTER_BANNED` 11 entries, `INVESTOR_BANNED` 8, `STUDIO_BANNED` 13, scope arrays at ~239-250 and ~340-356) must stay byte-identical, so do not extend those lists; add a fifth one.
5. **Verify chain.** `package.json` `fixtures:check` + `.github/workflows/ci.yml` new step after line 101 + `scripts/workflow-gate.test.ts` (new assertion beside the existing one at ~370-376) + `README.md` row 100. `scripts/readme.test.ts` pins script count and chain order; adding no new package script keeps it untouched. `scripts/launch-audit.mjs:39` already runs `pnpm fixtures:check`, so it picks the HUD check up for free.
6. **Generator test and lane.** `scripts/gen-hud-fmr.test.ts` (if it spawns the CLI) + `tooling/vitest/lanes.ts` `SERIAL.scripts` row with a measured reason. `scripts/test-lanes.test.ts` proves every listed file exists, so the row and the file ship together. Keep clock assertions out (`--now` style tests inject a date; no `performance.now`/`Date.now` subtraction outside the serial lane).
7. **Copy and `value`.** `features/shared/fmr/copy.ts` must contain neither `value` nor any `RENTER_BANNED`/`FMR_BANNED` phrase, because `FairRentCheck` renders inside `[data-fair-rent]` and two gates scan it: e2e `renter-fair-rent.spec.ts:26` `JUDGMENT = /appraisal|apprais|value|overpriced|underpriced|good deal|bargain/i` and SSR `fair-rent-ui.test.ts:9` `/\b(overpriced|underpriced|deal|appraisal|value)\b/i`. Any new FairRentCheck test asserting on card text uses the same regex.
8. **FairRentCheck placement and its harness.** Adding `<FmrBenchmark>` to `FairRentCheck.svelte` makes `FairRentCheck.browser.test.ts` and `testing/FairRentHarness.svelte` mount a component that wants `fetch`. Same commit: pass a `load` stub through the harness (or `vi.mock`), or the existing "0 spends" tests turn red or hit the network.

## Pattern Assignments

### `packages/core/src/markets/fmr.ts` (utility, transform)

**Analog:** `packages/core/src/markets/watched-zips.ts` (pure validators, no I/O, JSDoc explains the rule) and its barrel `markets/index.ts` (`export * from './watched-zips.js';`).

**ZIP rule to reuse (do not rewrite) - watched-zips.ts:8-17:**
```typescript
const ZIP_RE = /^\d{5}$/;
export function validateZip(
	input: string
): { ok: true; zip: string } | { ok: false; error: 'invalid' } {
	const zip = input.trim();
	if (!ZIP_RE.test(zip) || zip === '00000') return { ok: false, error: 'invalid' };
	return { ok: true, zip };
}
```
`fmrSource` and `lookupFmr` should call `validateZip` (same package, `./watched-zips.js`) instead of a second regex.

**Shape to copy for the new pure functions:** the research sketch (RESEARCH "Pure core", Code Examples): `bedroomColumn(b)`, `zipFromAddress(address)`, `SAMPLE_ZIP3`, `fmrSource(zip, sampleMode)`, plus `lookupFmr(data, zip, bedrooms)`, `fiscalYearLabel`, `federalFiscalYear(now: Date)` (UTC month >= 9 means next FY; `now` is a parameter, never `new Date()`), and a `FmrResult` discriminated union `{kind:'figure'|'too-many-bedrooms'|'no-match'|'no-input'}`. Named exports only, `.js` specifiers for in-package imports, tabs.

**Parity constraint:** `SAMPLE_ZIP3` and `federalFiscalYear` are twins of `scripts/lib/real-data-rules.mjs:18` (`SAMPLE_ZIP3 = ['742','702','858']`) and of `scripts/lib/hud-fmr-rules.mjs`. Core TS cannot be imported by `.mjs` scripts; copy the "parity test over a date matrix" idea into `gen-hud-fmr.test.ts` (it may import core by relative path, as `scripts/service-worker-guard.test.ts:10` imports `../apps/web/src/lib/precache-filter`).

**Barrel:** append `export * from './fmr.js';` to `packages/core/src/markets/index.ts`. Consumers import `@tran/core/markets` (package.json exports `"./markets": "./src/markets/index.ts"`). Money formatting stays in the component (`usd` from `@tran/core/format`), not in core.

---

### `packages/core/src/markets/fmr.test.ts` (test, transform)

**Analog:** `packages/core/src/markets/watched-zips.test.ts`.

```typescript
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { MAX_WATCHED_ZIPS, addWatchedZip, removeWatchedZip, validateZip } from './watched-zips.js';

describe('validateZip', () => {
	it.each(['7999', '799999', 'abcde', '00000', '', '7999a', '79999-1234'])('rejects %j', (z) => {
		expect(validateZip(z)).toEqual({ ok: false, error: 'invalid' });
	});
});
```
Copy: `it.each` tables for `bedroomColumn` (0..4 map, 5 and 20 are `'over'`, `-1`, `2.5`, `null` are null: M10), `zipFromAddress` (`74103`, `74103-1234` extract; `12345 Main St` with no comma ignored; 4 and 6 digit tails ignored), `fmrSource` four-case table (M9), `federalFiscalYear` boundary dates 2026-09-30 / 2026-10-01 (M2). `fast-check` is available in core if a property test is wanted. Default parallel lane; no clock.

---

### `apps/web/src/lib/data/hud/load.ts` (adapter, request-response)

**Analogs:** `apps/web/src/lib/leads/web3forms-sink.ts` for the injected-fetch signature; `apps/web/src/lib/features/shared/markets/watched-zip-record.ts` for zod/mini; `apps/web/src/service-worker/index.ts:26-33` and `routes/(marketing)/extension/+page.svelte:81` for `asset()`.

**Injected fetch (web3forms-sink.ts, ~55-58):**
```typescript
export async function submitInquiry(
	input: InquiryPayload,
	fetchImpl: typeof fetch = fetch
): Promise<SinkResult> {
```
Use `loadHudFmr(fetchFn: typeof fetch = fetch)`. The default is resolved at call time; importing the module must touch no network (`lib/analytics/beacon.ts:7-8` documents the same rule: "`globalThis.fetch` is resolved lazily inside `send`").

**zod/mini (watched-zip-record.ts:5, 24-34):**
```typescript
import * as z from 'zod/mini';
const isoDate = z.iso.datetime();
export const watchedZipRecordSchema = z.object({
	id: z.string().check(z.uuid()),
	schemaVersion: z.number().check(z.int(), z.positive()),
	zip: z.string().check(z.regex(/^\d{5}$/)),
	addedAt: z.number().check(z.int(), z.gte(0))
});
```
Schema for the file: `fiscalYear` int, `areas[]` each `{code,name,rent}` with `rent` an array of exactly 5 positive ints, `zips` record of `^\d{5}$` to an int index inside `areas`. A bad shape throws and is treated as a load failure (D-09).

**Core pattern (RESEARCH Code Examples, memo that never sticks on failure):**
```typescript
let memo: Promise<HudFmr> | null = null;
export function loadHudFmr(fetchFn: typeof fetch = fetch): Promise<HudFmr> {
	memo ??= fetchFn(asset('data/hud-fmr/fmr.json'))
		.then((r) => (r.ok ? r.json() : Promise.reject(new Error('hud-fmr-http'))))
		.then(parseHudFmr)
		.catch((e) => { memo = null; throw e; });
	return memo;
}
```
Imports: `import { asset } from '$app/paths';` (resolved by Kit, stubbed in Vitest by `app-paths.stub.ts`). Export a `resetHudFmrMemo()` for tests. Do not touch `gateway`, `ledger`, `Provenance` or Dexie (D-11). Never import the JSON statically (D-14).

**ESLint:** this is the only new `fetch(` site. The fetch call lives here, in `lib/data/hud/`, so the exemption in `eslint.config.js` is required (see that section).

---

### `apps/web/src/lib/data/hud/sample.ts` (utility, dynamic import)

**Analog:** `apps/web/src/lib/data/fixtures/load.ts` (whole file):
```typescript
export async function loadFixtureSet(): Promise<FixtureSet> {
	const [meta, metros, ...] = await Promise.all([
		import('./meta.json'),
		import('./metros.json'),
```
Copy: `export async function loadSampleFmr() { return (await import('../fixtures/fmr.json')).default; }` so the synthetic file lands in its own chunk. Do NOT add `fmr.json` to `FixtureSet` / `loadFixtureSet` / `fixture-fetch.ts` (those answer RentCast endpoints and `fixture-fetch.test.ts` pins their shape). The sample file is under `lib/data/**` where the `DATA_INTERNALS` ban applies to outsiders, which is fine: only `hud/load.ts` / the barrel reach it.

---

### `apps/web/src/lib/data/hud/load.test.ts` (test, request-response)

**Analog:** `apps/web/src/lib/leads/web3forms-sink.test.ts` lines 1-50.
```typescript
type FetchArgs = [string | URL | Request, RequestInit | undefined];
function fakeFetch(body: unknown, status = 200) {
	return vi.fn<(...args: FetchArgs) => Promise<Response>>(
		async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })
	);
}
const asFetch = (f: unknown) => f as typeof fetch;
```
Cases (map to mutations M14-M16): requested URL is exactly `/data/hud-fmr/fmr.json`; two loads make one fetch call; reject then succeed makes two calls (failure not memoized); `rent` of length 4, a negative rent, an out-of-range area index each reject. Node `web` project, parallel lane.

---

### `apps/web/src/lib/data/index.ts` barrel (config)

**Analog:** the same file, additive explicit exports with a header that says "Keep this list explicit and additive. Never re-export the RentCast client, fetch bridges, repos or grant issuing". Add:
```typescript
export { loadHudFmr, type HudFmr } from './hud/load';
export { loadSampleFmr } from './hud/sample';
```
(Existing lines use extensionless relative specifiers, e.g. `from './fixtures/sample-metros'`; follow that.) `loadHudFmr` is a read-only static-file loader, not a fetch bridge, so the header rule is satisfied; add one comment line saying so. The investor boundary test (`features/investor/data/investor-port.test.ts:304-321`, regex `DATA_BARREL_VALUE_IMPORT`) only forbids investor files from value-importing the barrel; `FmrBenchmark` lives in `features/shared/fmr/`, so it is outside that scan. The investor `AnalyzerForm.svelte` must pass props only and must not import `#lib/data` (it imports the shared component, not the barrel).

---

### `apps/web/src/lib/features/shared/fmr/FmrBenchmark.svelte` (component)

**Analogs (compose):**

1. Sample chip and card wrapper, `FairRentCheck.svelte:18-37`:
```svelte
const sample = $derived(runtime.mode?.source !== 'rentcast');
const SAMPLE = { source: 'sample', fetchedAt: 0, stale: false } as const;
...
{#if sample}
	<ProvenanceChip provenance={SAMPLE} now={0} />
{/if}
```
In sample mode put `data-provenance="sample"` on the block and render this exact chip; `features/shared/data/sample-chip-check.ts` (`findUnbadgedSampleCards`) fails any `[data-provenance="sample"]` block lacking a visible `[data-provenance-chip="sample"]`.

2. HUD tag: copy `ProvenanceChip.svelte` class tokens, do NOT render `ProvenanceChip` with a live provenance (it prints "RentCast"). Lines 4-9 (lucide import style `import Database from '@lucide/svelte/icons/database';`), 28-36 (class strings):
```svelte
const BASE = 'inline-flex items-center gap-1 border px-2 py-1 text-label font-semibold tabular-nums';
sample: 'rounded-full whitespace-nowrap border-border-strong bg-accent-surface text-foreground',
live: 'rounded-full whitespace-nowrap border-transparent bg-secondary-surface text-secondary',
```
Markup: `<span data-hud-tag class="{BASE} rounded-full whitespace-nowrap border-transparent bg-secondary-surface text-secondary"><Landmark class="size-3.5" aria-hidden="true" />HUD benchmark</span>`. Verify the icon file exists under `node_modules/@lucide/svelte/icons/` before use (A10). `scripts/ui-class-guard.mjs` is a verify step: use only existing tokens.

3. "What is this?" disclosure, `EstimateResult.svelte:86-91`:
```svelte
<details class="min-w-0">
	<summary
		class="inline-flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
	>
```
Native `<details>`, no popover library. External link `rel="external noopener"` to `https://www.huduser.gov/portal/datasets/fmr.html` (navigation is not `connect-src`; CSP oracle unchanged).

**Props and data flow:** `{ zip, bedrooms, sample, load = loadHudFmr }` where `load` is injectable for tests. Imports: `import { loadHudFmr, loadSampleFmr } from '#lib/data/index.ts';` (barrel only), `import { bedroomColumn, fmrSource, lookupFmr } from '@tran/core/markets';`, `import { usd } from '@tran/core/format';`, `import ProvenanceChip from '#lib/features/shared/data/ProvenanceChip.svelte';`. Load in `onMount`/`$effect` (the spend-from-effect ESLint rule only targets `gateway`/`scheduler`, but keep the load out of module scope). Render area name as text, never `{@html}`. Reserve one `min-h` line while loading (`aria-busy`, no live region). Mark the root `data-fmr` (SSR test M12 counts `[data-hud-tag]` inside `[data-fmr]`).

**Rules baked into markup (D-03, D-16):** no `%`, no above/below wording, no colour classes keyed to value, HUD block is a sibling of the estimate block, never inside it. No `fair rent`, `market value`, `value`, `appraised`.

**Boundaries:** `features/shared/**` may not import portal folders (`SHARED_NO_PORTALS`, `eslint.config.js` ~311-313) and gets `DATA_INTERNALS` as a restricted import. Do NOT place it under `features/shared/markets/` (that path is `INVESTOR_SCOPES` and would be linted with the investor list only).

---

### `apps/web/src/lib/features/shared/fmr/copy.ts` (utility)

**Analog:** `apps/web/src/lib/features/shared/data/copy/provenance.ts` (constants imported as `import { CHIP_LIVE_PREFIX, CHIP_SAMPLE, CHIP_STALE_SUFFIX } from './copy/provenance';` in ProvenanceChip.svelte:8). One file of exported string constants / small template functions; every user-facing string for the block lives here so the banned-terms scope (`FMR_SCOPE`) and the SSR test read one file. Strings come from CONTEXT D-04/D-05/D-06/D-08/D-09/D-18/D-21 and RESEARCH "Copy". Sample line must not say HUD: "Sample Fair Market Rent, ..." (D-20, RESEARCH Q8). Avoid the global-banned words `appraisal`, `appraise*`, `guarantee*`.

---

### `apps/web/src/lib/features/shared/fmr/fmr.ssr.test.ts` (test, SSR)

**Analogs:** `renter/fair-rent/fair-rent-ui.test.ts:1-25` (render via `svelte/server`, strip tags, `JUDGMENT` regex) and `shared/markets/markets-ui.ssr.test.ts:1-25` (`html()` helper).
```typescript
import { render } from 'svelte/server';
const html = (c: Component<any>, props: Record<string, unknown>) =>
	render(c, { props }).body.replace(/<!--[\s\S]*?-->/g, '');
```
`FmrBenchmark` loads in `onMount`, which does not run on the server, so SSR proves only the empty/initial markup. Put the content-rich states (figure, too-many-bedrooms, no-match, note order, link `rel`, non-endorsement sentence, exactly one `[data-hud-tag]`, zero `[data-provenance-chip="live"]`) either on a presentational child (for example `FmrLine.svelte` taking a `FmrResult` prop, which SSR can render) or in the browser test. Recommend the split: `FmrBenchmark` (loads) renders `FmrLine` (pure props), mirroring `ZipMedianResult.svelte` words a core comparison. Also assert `copy.ts` text against `/\b(value|overpriced|bargain|deal|appraisal)\b/i`.

---

### `apps/web/src/lib/features/shared/fmr/FmrBenchmark.browser.test.ts` (test, browser)

**Analog:** `renter/fair-rent/FairRentCheck.browser.test.ts` lines 1-40:
```typescript
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { axeViolations } from '#lib/testing/axe.ts';
```
Render with `load` prop returning a small in-memory `HudFmr` (no fetch). Cover: line appears with address ZIP + bedrooms and no key (investor placement through a minimal harness, since the real `AnalyzerForm` needs the investor port); `axeViolations` empty; card text with both a RentCast estimate and the HUD block contains no `%`/above/below (M11); bedrooms null renders nothing (M27). `findUnbadgedSampleCards` from `shared/data/sample-chip-check.ts` for sample mode (M13). Parallel browser lane unless it needs raised timeouts.

---

### `apps/web/static/data/hud-fmr/fmr.json` (committed real data)

**Format analog:** `apps/web/src/lib/data/fixtures/metros.json` (one object per line, tabs, Prettier-formatted) but this file is `.prettierignore`d and emitted by the generator with one area per line and one ZIP per line (RESEARCH Q4). Shape: `{ "schema":"tran-hud-fmr","version":1,"fiscalYear":2027,"effective":"2026-10-01","source":{...},"notice":"...","areas":[{"code","name","rent":[5 ints]}],"zips":{"74103":12} }`.

**Real-data guard facts (scripts/lib/real-data-rules.mjs):** line 5 `DATA_PATH` matches `static/data/...`, line 6 `TEXT_EXT` includes json, line 9-10 `PHONE` flags any 10-digit run `(?<![\d-])...([2-9]\d{2})...([2-9]\d{2})...(\d{4})(?![\d-])`. So: never write the 10-digit `fips` (D-23), never write any 10+ digit run. Area codes (`METRO46140M46140`), 5-digit ZIPs, 4-digit rents are safe. `.gitleaks.toml` default ruleset; run `pnpm secrets:scan` after the first commit of the file (A7).

---

### `apps/web/src/lib/data/fixtures/fmr.json` (synthetic, generated)

**Analog:** `scripts/gen-fixtures.mjs` `METROS` (lines 30-60+) is the data source; the fixture is derived from it, not hand-edited. `fixtures-guard.test.ts` / `findFixtureProblems` (`real-data-rules.mjs` ~23-60) rules that apply to it because `FIXTURE_PATH = /(^|\/)apps\/web\/src\/lib\/data\/fixtures\/[^/]+\.json$/`:
```javascript
if (key === 'zipCodes') { value.forEach((zip, i) => { if (!isSampleZip(String(zip))) problems.push(...)
if (key === 'zipCode' && ...) { if (!isSampleZip(String(value))) ... }
```
Therefore: ZIPs go in arrays named `zipCodes` (checked), any key named `id` must contain a sample ZIP3 (`fmr-742`, `fmr-702`, `fmr-858`), ZIP used as an object key is unchecked (so do not rely on it). Use the six `METROS[].zipCodes` (74201, 74203, 70201, 70204, 85801, 85806) and three areas with invented names. No `fiscalYear` in it (label computed at render so it never looks stale).

---

### `scripts/gen-fixtures.mjs` (changed: fixture registry)

**Self-analog.** Edit points:
- `FIXTURE_FILES` array lines 17-24: add `'fmr.json'`.
- `generateFixtureData()` return, lines 470-503: add `'fmr.json': buildFmr(METROS)` and `counts.fmrAreas: 3` in `meta.json` (current counts: `{ rentals: 60, sales: 40, rentEstimates: 100, saleEstimates: 40, markets: 6 }`).
- The header comment says "the six fixture files" (line 3) and `main` logs `Wrote ${FIXTURE_FILES.length} fixture files`; update the "six" in comments; the `--check` success line `Fixtures match generator output (${FIXTURE_FILES.length} files)` (line ~538) is pinned by the test as `(6 files)`.
- `renderFixtureFiles()` (506-517) formats every entry through Prettier from the canonical fixture path, so the new file needs no special render path.

**Counts in `meta.json`:** `apps/web/src/lib/data/fixtures/meta.json` line 7 `counts`. Check `FixtureSet['meta']` type in `fixtures/fixture-fetch.ts` for a counts type that may need `fmrAreas`; it is the one place the type could break `svelte-check`.

---

### `scripts/gen-fixtures.test.ts` (changed)

**Self-analog**, pinned lines: name list `expect([...FIXTURE_FILES].sort()).toEqual([...six names...].sort())` (~47-56), `expect(clean.stdout).toContain('Fixtures match generator output (6 files)')` (~65), counts test (~96-105) and its title "60 rentals, 40 sales, ..., 6 markets". Update to seven names, `(7 files)`, add an assertion that `fmr.json` has 3 areas. This file is already in `SERIAL.scripts` ("3.7 s under full load"), so its lane row does not change, but its measured time grows slightly (no action).

---

### `scripts/gen-hud-fmr.mjs` and `scripts/lib/hud-fmr-rules.mjs` (generator, batch)

**Analog:** `scripts/gen-fixtures.mjs` for the CLI shape; `scripts/lib/real-data-rules.mjs` for the "pure rules in `lib/`, I/O in the CLI" split (its header: "Pure, unit-testable rules ... No I/O here: scripts/guard-real-data.mjs supplies file lists and contents").

**CLI skeleton to copy (gen-fixtures.mjs:520-552):**
```javascript
async function main(argv) {
	const outIndex = argv.indexOf('--out');
	const outArg = outIndex >= 0 ? argv[outIndex + 1] : undefined;
	if (outIndex >= 0 && !outArg) {
		console.error('Usage: node scripts/gen-fixtures.mjs [--out <dir>] [--check]');
		return 2;
	}
	...
	if (argv.includes('--check')) {
		const drift = FIXTURE_FILES.filter(...);
		if (drift.length) { ...; console.error('Regenerate with: ...'); return 1; }
		console.log(`Fixtures match generator output (${FIXTURE_FILES.length} files)`);
		return 0;
	}
	...
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	process.exitCode = await main(process.argv.slice(2));
}
```
Imports: `import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'; import { dirname, join, resolve } from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';` and `export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');`. Export pure helpers so the test imports them without spawning (the `ANCHOR, FIXTURE_FILES, generateFixtureData` import in gen-fixtures.test.ts:7).

**Differences the planner must spell out:**
- `--check` here has TWO jobs: integrity of the committed `fmr.json` (M25 list) and staleness against `now` (`staleness(fileFy, now)` from RESEARCH Code Examples; exit 1 on stale, exit 0 with a warning inside grace). Add a `--now <ISO>` flag (no existing script has one, `grep -- --now scripts/*.mjs` is empty) so tests can inject the date without a clock; default `new Date()` only in `main`.
- Generate mode takes the workbook as an argument (D-23: `../hud-source/FY27_FMRs.xlsx`, outside the repo). The generated file has no `fips`, no 10-digit run; run `findProblems` from `real-data-rules.mjs` on the output string before writing and fail if it returns anything.
- Cache the two Census files in `.tools/hud-fmr/` (`.tools/` already in `.gitignore` and `.prettierignore`) and record their sha256 via `node:crypto`. Native `fetch` is fine in a script (the ESLint fetch ban is scoped to `apps/web/src`).
- Emit with `JSON.stringify` by hand, one area / one ZIP per line (not through Prettier; file is ignored).

---

### xlsx reading with no dependency (utility, file-I/O)

**Finding:** the repo has NO xlsx reader and no general zip reader. Closest pieces:
- `scripts/assert-extension.mjs:264-287` `listZipEntries(buf)`: finds the EOCD record (`0x06054b50`) and walks central-directory records (`0x02014b50`), reading `nameLen/extraLen/commentLen`. It returns names only (no offsets, no data). Extend that walk to also read the compressed size (offset+20), uncompressed size (+24), local-header offset (+42) and method (+10), then read the local header (`0x04034b50`, name/extra lengths at +26/+28) to find data start.
- `apps/web/src/lib/seo/woff.server.ts:1,23`: `import { inflateSync } from 'node:zlib'` with `comp < orig ? inflateSync(raw) : raw`. For zip method 8 (deflate) use `inflateRawSync` from the same module; method 0 is stored.
- Test builders: `scripts/extension-release-checks.test.ts:32-75` and `scripts/assert-extension.test.ts:~128` both define `makeZip(entries)` producing a STORED zip with EOCD (`crc32` from `node:zlib`). Reuse that helper (copy it; both are local to their test files) to build a synthetic mini-xlsx in `gen-hud-fmr.test.ts`. A stored-entry test does not exercise inflate, so add one deflated entry using `deflateRawSync` (precedent for zlib deflate in a script: `scripts/gen-test-tile.mjs:11` `deflateSync`).
- Needed xlsx parts (OOXML): `xl/sharedStrings.xml` (string table), `xl/worksheets/sheet1.xml` (rows, `<c r="A1" t="s"><v>idx</v></c>`), no styles needed. Parse with a small regex/tokenizer; there is no XML parser dependency in the repo and none may be added (D-17). The 375,708-byte file is small. Hard-fail on unknown header (RESEARCH alias-list rule) using the verified header from D-23: `stusps, state, hud_area_code, countyname, county_town_name, metro, hud_area_name, fips, pop2024, fmr_0..fmr_4`.

Where to put it: a pure function `readXlsxRows(buf)` in `scripts/lib/hud-fmr-rules.mjs` (or `scripts/lib/xlsx-mini.mjs`) so it is unit-testable.

---

### `scripts/gen-hud-fmr.test.ts` (test, batch)

**Analog:** `scripts/gen-fixtures.test.ts` for spawn/`--check`/temp-dir mechanics:
```typescript
const runCheck = (dir: string) =>
	spawnSync(process.execPath, ['scripts/gen-fixtures.mjs', '--check', '--out', dir], {
		cwd: repoRoot, encoding: 'utf8' });
const tmpDirs: string[] = [];
afterAll(() => { for (const dir of tmpDirs) rmSync(dir, { recursive: true, force: true }); });
```
and `scripts/guard`-style plant tests from `fixtures-guard.test.ts` (assemble planted values from fragments: `const j = (...parts: string[]) => parts.join('');`). Cases are the RESEARCH Validation rows: staleness boundary dates (M1-M3), join omission/keep/New England (M5-M7), sample-prefix exclusion (M8), M22 (plant a 10-digit `fips` string assembled with `j(...)` and assert `findProblems(...)` flags it), M25 one test per planted defect, M26 coverage floor, `--check` exit code via spawned CLI with `--now` (M4). Synthetic mini-tables only; never read the real workbook in a test.

**Lane:** spawns a process, so add `{ file: 'gen-hud-fmr.test.ts', reason: '<n> s under full load (<p>% of 5 s)' }` to `SERIAL.scripts` in `tooling/vitest/lanes.ts` using the same measured-reason style as the `gen-fixtures.test.ts` row (`{ file: 'gen-fixtures.test.ts', reason: '3.7 s under full load (74% of 5 s)' }`). If the pure-function tests are split into a second file with no spawn, that file stays in the default lane.

---

### `eslint.config.js` and `scripts/eslint-rules.test.ts` (changed)

**Edit 1 - messages, lines ~11-24:** both `message` strings read `'fetch is allowed only in adapter folders (lib/data/rentcast, lib/ai/providers, lib/leads, lib/analytics).'`; add `lib/data/hud`.

**Edit 2 - exemption, lines 176-184 (exact block):**
```javascript
{
	// Phase 10: lib/analytics holds the first-party beacon, the only new fetch (RESEARCH Pattern 10).
	files: [
		`${WEB}/lib/data/rentcast/**`,
		`${WEB}/lib/ai/providers/**`,
		`${WEB}/lib/leads/**`,
		`${WEB}/lib/analytics/**`
	],
	rules: { 'no-restricted-syntax': 'off' }
},
```
Insert `${WEB}/lib/data/hud/**` and keep the `files: [...], rules: { 'no-restricted-syntax': 'off' }` shape because `trust-claims.test.ts` parses it by regex.

**Test edit - `scripts/eslint-rules.test.ts:128-143`:**
```typescript
test.each([`${WEB}/lib/ai/providers`, `${WEB}/lib/leads`])(
	'adapter folder %s: fetch() is allowed',
	async (folder) => {
		const messages = await lint(`${folder}/__lintfix__/adapter-fixture.ts`, adapterFetch);
		expect(ruleIds(messages)).toEqual([]);
	}
);
```
Add `${WEB}/lib/data/hud` to that list. New controls (mutations M19, M20), modelled on the existing ones: (a) `fetch` in `${WEB}/lib/features/shared/fmr/__lintfix__/x.ts` still yields one `no-restricted-syntax` error (copy `plainSvelteFetch` test at ~120-126); (b) a `features/shared` file importing `#lib/data/index.ts` is allowed and importing `#lib/data/hud/load.ts` is rejected (copy the pair at ~425-430: `importModule('#lib/data/gateway.ts')` rejected, `#lib/data` allowed). This file is already serial ("13.5 s under full load"); no lane change.

---

### `apps/web/src/lib/precache-filter.ts` and tests (changed)

**Self-analog (the whole function, lines ~5-7):**
```typescript
export function isPrecacheable(path: string): boolean {
	return !/(^|[\\/])\./.test(path) && !/(^|[\\/])extension-install[\\/]/.test(path);
}
```
Append `&& !/(^|[\\/])hud-fmr[\\/]/.test(path)` (RESEARCH Code Examples). Update the header comment (it explains the `extension-install` exclusion; add one sentence for `hud-fmr`).

**`precache-filter.test.ts` pattern to copy:**
```typescript
test('install screenshots are not precached, with or without a leading slash', () => {
	expect(isPrecacheable('/extension-install/chrome-1-developer-mode.png')).toBe(false);
	expect(isPrecacheable('extension-install/edge-3-loaded.png')).toBe(false);
});
test('a similarly named path is still precached', () => {
	expect(isPrecacheable('/icons/extension-install.png')).toBe(true);
	expect(isPrecacheable('icons/my-extension-install/x.png')).toBe(true);
});
```
Add: `data/hud-fmr/fmr.json` and `/data/hud-fmr/fmr.json` are false; `data/hud-fmr-notes.png` and `icons/my-hud-fmr/x.png` stay true (M18). Also add `data/hud-fmr/fmr.json` to the `precacheFiles(assets)` list case in `scripts/service-worker-guard.test.ts:~84-94` (expects `['manifest.webmanifest', 'icons/icon-192.png']`). `apps/web/tests/e2e/pwa.spec.ts:34-64` (`precache holds only build assets`): add `expect(paths.some((p) => p.includes('/hud-fmr/'))).toBe(false)` after the `paths` list is built (line ~60).

---

### `scripts/lib/banned-terms-rules.mjs` and `scripts/banned-terms.test.ts` (changed)

**Analog:** the Phase 9 studio block: `STUDIO_SCOPE` + `STUDIO_BANNED` (rules lines ~150-175) and its entry in `SCOPED_LISTS` (~178-183):
```javascript
const SCOPED_LISTS = [
	{ scopes: RENTER_SCOPES, list: RENTER_BANNED },
	{ scopes: INVESTOR_SCOPES, list: INVESTOR_BANNED },
	{ scopes: AGENT_SCOPES, list: AGENT_BANNED },
	{ scopes: STUDIO_SCOPE, list: STUDIO_BANNED }
];
```
Add `FMR_SCOPE = ['apps/web/src/lib/features/shared/fmr/', 'apps/web/src/lib/data/hud/', 'packages/core/src/markets/fmr.ts']` and `FMR_BANNED` (entries: `fair rent` as `\bfair\s+rent\b`, `fair market value`, `market value`, `appraised`, `overpriced`, `bargain`, `good deal`; same `words()` helper). `fair-rent` with a hyphen does not match `\bfair\s+rent\b`, so existing identifiers are safe. The file-level scan list `SCOPE` (the folders `collectFiles` walks) must also get `'apps/web/src/lib/features/shared/fmr'`, `'apps/web/src/lib/data/hud'` and the core file (the CLI only scans folders in `SCOPE`; `packages/core` is not in it today, so a single-file scope needs either a folder entry `packages/core/src/markets` or leaving the core file out of the gate and keeping it copy-free by review; call it out to the owner). Test files are excluded by `EXCLUDED = /\.(test|spec)\.[tj]s$/i`.

**Test pattern to copy (banned-terms.test.ts ~470-600):** a `describe` with `test.each([[label, text], ...])('flags %j in ... copy')`, a list-pin test `expect(FMR_BANNED.map(([label]) => label)).toEqual([...])`, a scope-pin test, a "phrase wrapped across lines is caught" test, a scoping test (same text outside scope not flagged by the scoped list but global terms still hit), and the CLI non-vacuity test using `withTree({ [FMR_FIXTURE]: line, [PAGE]: CLEAN_PAGE }, (dir) => { const r = runCli(dir); expect(r.status).toBe(1); ... })`. Add import of the new exports to the import block at lines 7-23 of the test. M24: removing `FMR_SCOPE` from `SCOPED_LISTS` must fail the non-vacuity test.

---

### `package.json`, `.github/workflows/ci.yml`, `scripts/workflow-gate.test.ts`, `README.md`, `.prettierignore` (changed)

- `package.json:29`: `"fixtures:check": "node scripts/gen-fixtures.mjs --check"` becomes `"node scripts/gen-fixtures.mjs --check && node scripts/gen-hud-fmr.mjs --check"`. Do not add a package script (D-15; `readme.test.ts:41-60` pins script count and the `verify` chain order, and `verify` at line 45 already contains `pnpm fixtures:check`).
- `.github/workflows/ci.yml:101`: after `- run: node scripts/gen-fixtures.mjs --check` add `- run: node scripts/gen-hud-fmr.mjs --check` in the same `quality` job (after `pnpm install`, same position constraint).
- `scripts/workflow-gate.test.ts:~370-376`, existing pattern:
```typescript
test('quality runs the fixture drift check after pnpm install (it needs Prettier)', () => {
	const quality = job('quality');
	const install = quality.indexOf('run: pnpm install --frozen-lockfile');
	const fixtures = quality.indexOf('run: node scripts/gen-fixtures.mjs --check');
	expect(install).toBeGreaterThan(-1);
	expect(fixtures).toBeGreaterThan(install);
});
```
Add a sibling test for `node scripts/gen-hud-fmr.mjs --check` (after install; the HUD check does not need Prettier, but keep order consistent).
- `README.md:100` row text: append "and the HUD Fair Market Rent file's integrity and fiscal year". `readme.test.ts` only pins that a row exists per script.
- `.prettierignore`: add `apps/web/static/data/hud-fmr/` (file format: one path per line, existing entries like `.tools/`, `**/__screenshots__/`). Without it `prettier --check .` (root `lint`) reformats the 500 KB JSON.

---

### `apps/web/src/lib/features/renter/fair-rent/FairRentCheck.svelte` (changed)

**Self-analog, lines 39-43:**
```svelte
<ZipMedianTier {row} />

<div class="border-t border-border pt-6">
	<RentEstimateTier {row} />
</div>
```
Add after it, same wrapper idiom (RESEARCH Q7, owner to confirm card-level reading, D-22):
```svelte
<div class="border-t border-border pt-6">
	<FmrBenchmark zip={row.zipCode} bedrooms={row.bedrooms} {sample} />
</div>
```
with `import FmrBenchmark from '#lib/features/shared/fmr/FmrBenchmark.svelte';` beside the existing imports (lines 7-11). `sample` is the existing `$derived` at line 17; `row.zipCode` is `string`, `row.bedrooms` is `number | null` (`packages/core/src/listings/types.ts:45-49`). The block sits outside both tiers so the sibling-not-inside rule (Pitfall 8) holds. This file is in `RENTER_SCOPES`, so its own copy is scanned by the renter list; it adds no copy.

**Harness + test (pin 8):** `testing/FairRentHarness.svelte` must forward a `load` stub to `FairRentCheck` (or the test `vi.mock`s `#lib/data/index.ts`'s `loadHudFmr`), and `FairRentCheck.browser.test.ts` needs one case: HUD block present with a stub, estimate result text unchanged, no spend. `FairRentCheck` therefore needs an optional `fmrLoad` prop passed through to `FmrBenchmark`.

---

### `apps/web/src/lib/features/investor/analyzer/AnalyzerForm.svelte` (changed)

**Self-analog, lines 34-40:**
```svelte
{#snippet incomeAutofill(s, ctx)}
	{#if port.source()}
		{#key port.source()}
			<AutofillButton {port} {s} target="rent" onaddressmissing={ctx.addressMissing} />
		{/key}
	{/if}
{/snippet}
```
Render the benchmark OUTSIDE the `{#if port.source()}` (D-02: no key, no gateway needed) as a second element in the snippet. Inputs: `s.form.address` (free text, `AnalyzerPage.svelte:460-471`) and `s.form.bedrooms` (a string; parse with the same rule as `form-model.ts:270-275`, `bedrooms(s)`: empty is null, `/^\d+$/` and `<= 20` is the number). Convert through core `zipFromAddress(s.form.address)` and a small local parse; do not import the parser from `form-model.ts` if it is not exported (check export; if not, parse `/^\d+$/` inline). `sample={port.mode() === 'sample'}` (research Q9; `port.mode()` is in `investor-port.ts`). The slot is rendered at `AnalyzerPage.svelte:655`: `{#if incomeAutofill}<div class="mt-4">{@render incomeAutofill(s, autofillCtx)}</div>{/if}`. The investor boundary (`investor-port.test.ts:304-321`) allows importing a `features/shared` component; it forbids a value import of `#lib/data`. Keep `AnalyzerForm.svelte` free of that import.

Header comment of `AnalyzerForm.svelte` (lines 1-12) describes the two autofill slots; add one sentence for the HUD line.

---

### `apps/web/src/lib/content/trust/claims.ts` and `scripts/trust-claims.test.ts` (changed; pin 1)

**claims.ts:25-28:** the statement `'A lint rule rejects a fetch call in the site code outside four adapter folders (RentCast, AI providers, lead forms and the usage counter) and the service worker file.'` becomes "five adapter folders (RentCast, the HUD benchmark file, AI providers, lead forms and the usage counter)". Keep `context` containing "fetch calls only" and `evidence: ['eslint.config.js', 'scripts/eslint-rules.test.ts']`.

**trust-claims.test.ts:69-84 (lines to change):**
```typescript
// Four adapter folders and one exact file (the service worker).
expect(off.filter((f) => f.endsWith('/**`'))).toHaveLength(4);
...
expect(c.statement).toMatch(/four adapter folders/);
```
to `five` / `toHaveLength(5)` / `/five adapter folders/`. The `BANNED_PHRASES` test above it (lines ~55-62) scans the whole claim text: the new wording must avoid those phrases. Pitfall 3.

---

### `apps/web/src/routes/(marketing)/legal/data-coverage/+page.svelte` (changed)

**Self-analog:** the existing `<h2>` sections (lines 18-45) and `ExternalLink` usage:
```svelte
<h2>Where listings come from</h2>
<p>... <ExternalLink href="https://www.rentcast.io/api"> RentCast API </ExternalLink>, using your own RentCast key. Tran is not affiliated with RentCast.</p>
```
Add a "Fair Market Rent benchmark" `<h2>` with RESEARCH Q1 wording (figures are HUD's, unchanged; the ZIP-to-area match is this site's own work using Census Bureau relationship files; about three in four ZIP areas match; the non-endorsement sentence) and an `ExternalLink` to `https://www.huduser.gov/portal/datasets/fmr.html`. **Pinned test:** `apps/web/tests/e2e/marketing.spec.ts:35-40,127-129` (`DATA_COVERAGE` list, `toContainText` per string) is additive-safe; do not alter existing strings. `LegalPage.svelte:9` has `updated = '4 October 2026'` as a default, and `marketing.spec.ts:41-46 LAST_UPDATED` pins `'legal/data-coverage/': 'Last updated: 4 October 2026'`. If the page passes a new `updated` prop, update that line in the same commit; simplest is to leave the date alone. The path is routed in `scripts/assert-csp.mjs:49` (no change). Privacy page: no change needed (one same-origin file, no ZIP leaves the device); `marketing.spec.ts:42` pins privacy "Last updated: 16 December 2026", untouched. This route is in `SCOPE` (`apps/web/src/routes`), so global banned terms apply.

---

### `apps/web/tests/e2e` (new spec and changed specs)

**New spec analog:** `renter-fair-rent.spec.ts` for setup, and `helpers/ai-mocks.ts:306-316` for the request counter:
```typescript
export function countRequests(page: Page, hostSubstring: string): { readonly count: number } {
	const seen: string[] = [];
	page.on('request', (r) => { if (r.url().includes(hostSubstring)) seen.push(r.url()); });
	return { get count() { return seen.length; } };
}
```
Call `countRequests(page, 'hud-fmr/fmr.json')` BEFORE `page.goto`. `net` (from `support/network.ts`) only counts requests a mock answered and aborts non-local hosts, so same-origin `fmr.json` is neither counted nor denied; assert `rentcastCalls(net) === 0`, `net.external` empty (also asserted automatically at teardown, `network.ts` ~100), and `countRequests(...).count === 1` for many lookups. Renter: `import { test, expect, RENTER_TEST_OPTIONS, rentcastCalls } from './support/network'; test.use(RENTER_TEST_OPTIONS);` (blocks service workers so `page.route` sees everything) and `openListing(page, 'SAMPLE-74201-R017')` style navigation. Sample fixture listings are ZIP 74201: sample mode shows the "Sample Fair Market Rent" line and the Sample chip. For a real-ZIP HUD line, serve a stubbed `fmr.json` through `page.route('**/data/hud-fmr/fmr.json', ...)` with a tiny file (do not depend on the real file's contents). Investor placement: `investor/helpers.ts` exports (`INVESTOR_TEST_OPTIONS`, `blockRentCast`, `expectNoAxeViolations`, `expectNoHorizontalScroll`, `mockSubjectAddress`), `openAnalyzer(page)` pattern from `investor/autofill.spec.ts:~30`: `page.goto('investor/analyze/')` then `await expect(page.locator('#analyzer-form[data-restored="true"]')).toBeAttached();` and `type(page, '#address', ...)` / `#bedrooms` fields. The sample deal address `5090 Gildenreach Blvd, Harlow Springs, OK 74201` (sample-deal.ts:25) is a sample ZIP.

**Changed - `renter-fair-rent.spec.ts:26`:** the `JUDGMENT` regex (with `value`) is applied to section text; add a case that, with the HUD block present, the whole `[data-fair-rent]` text still does not match it. No change to the regex. Live-mode specs that count RentCast calls (`expect(rentcastCalls(net)).toBe(1)` in `openLiveListing`) must stay green: the HUD fetch is same-origin, not RentCast.

**Sweeps:** `renter-demo-credible.spec.ts`, `investor/sweep.spec.ts` ("every [data-provenance="sample"] block carries a visible Sample data chip", axe at 1280 and 375px with text-spacing overrides) and `a11y*.spec.ts` now cross the new block in sample mode; re-run, no edit expected unless the 375px layout overflows. The investor sweep denies every unmocked non-local host; same-origin `fmr.json` is allowed.

---

### `tooling/vitest/lanes.ts` (changed)

**Self-analog, `scripts:` array (lines ~100-125), row style:**
```typescript
{ file: 'gen-fixtures.test.ts', reason: '3.7 s under full load (74% of 5 s)' },
```
Add the `gen-hud-fmr.test.ts` row only if it spawns the CLI. Paths are literal files relative to the project root (`scripts/` project root, so `'gen-hud-fmr.test.ts'` without `scripts/`). `scripts/test-lanes.test.ts` proves each entry exists and forbids elapsed-time assertions and raised timeouts elsewhere, so keep new tests free of both.

---

### `docs/HUD-FMR-REFRESH.md` (doc)

**Analog:** `docs/EXTENSION-INSTALL.md` / `docs/DEPLOY-CHECKLIST.md` (checklist doc, owner-run). Do not add a RUNBOOK heading (`scripts/runbook.test.ts` pins `## ` headings and order). `prettier --check .` covers `docs/*.md` (only `.planning/`, `CLAUDE.md`, `.github/` are ignored), so format it as Prettier would. Content from RESEARCH Q2/Q3/Q5: the browser download of the County Level Data workbook (huduser.gov WAF blocks scripts), the one command (`node scripts/gen-hud-fmr.mjs <path-to-FY27_FMRs.xlsx> --fy <year>`), the staleness rule and dates (FY2027 data valid to 2027-11-29, 60-day grace after 1 Oct), the 65% / per-state-zero floor, "never write the FIPS", where the Census files are cached (`.tools/hud-fmr/`), the April revision note (A8), and the `--check` command. Also state the gap that a RentCast county pass-through was rejected (Q3b).

---

## Shared Patterns

### Injected `fetch` and `now`
**Source:** `apps/web/src/lib/leads/web3forms-sink.ts:55-58` (`fetchImpl: typeof fetch = fetch`), `apps/web/src/lib/analytics/beacon.ts:7-8` (lazy `globalThis.fetch`), tests with `vi.fn` fakes (`web3forms-sink.test.ts:19-26`).
**Apply to:** `lib/data/hud/load.ts`, `FmrBenchmark.svelte` (`load` prop), `gen-hud-fmr.mjs` (`--now`), every test.

### Barrel-only data import
**Source:** `eslint.config.js` `DATA_INTERNALS` (~28-39) and `apps/web/src/lib/data/index.ts` header.
**Apply to:** `features/shared/fmr/*`, `FairRentCheck.svelte`, anything under `features/`. Never `#lib/data/hud/load.ts` directly (M20).

### Provenance: tag vs chip
**Source:** `ProvenanceChip.svelte:28-36` classes; `FairRentCheck.svelte:18` `SAMPLE` constant; `sample-chip-check.ts`.
**Apply to:** `FmrBenchmark` only. Live HUD: own `<span data-hud-tag>`; sample: the existing Sample chip plus `data-provenance="sample"` on the block. `Provenance` and the shortlist zod enum `['rentcast','sample']` are not widened.

### Real-data guard and sample prefixes
**Source:** `scripts/lib/real-data-rules.mjs` (DATA_PATH line 5, PHONE lines 9-10, FIXTURE_PATH line 16, SAMPLE_ZIP3 line 18).
**Apply to:** `static/data/hud-fmr/fmr.json` (no 10-digit run), `fixtures/fmr.json` (sample ZIPs in `zipCodes` arrays, ids with a sample ZIP3), generator output check. Do not weaken `PHONE`.

### Pure rules module plus thin CLI
**Source:** `scripts/lib/real-data-rules.mjs` + `scripts/guard-real-data.mjs`; `scripts/gen-fixtures.mjs` `main(argv)` returning an exit code and `process.exitCode = await main(...)`.
**Apply to:** `gen-hud-fmr.mjs` and `hud-fmr-rules.mjs`.

### Banned copy
**Source:** `scripts/lib/banned-terms-rules.mjs` (global `BANNED` appraisal/apprais*/guarantee*; renter list; STUDIO pattern).
**Apply to:** `copy.ts`, `FmrBenchmark.svelte`, the data-coverage section, the trust claim text, `docs/` is not scanned (`SCANNED_EXT` covers `.md` but only inside `SCOPE` folders).

### Test-lane placement
**Source:** `tooling/vitest/lanes.ts`; `apps/web/vitest.browser.config.ts` include glob.
**Apply to:** every new test (default lane, except a spawning generator test).

## No Analog Found

| File / concern | Role | Data flow | Reason |
|----------------|------|-----------|--------|
| xlsx (OOXML) reader | utility | file-I/O | No xlsx or general zip extraction exists anywhere in the repo. Parts exist: `assert-extension.mjs:264-287` walks the zip central directory (names only), `woff.server.ts:23` inflates with `node:zlib`, and two tests build STORED zips (`extension-release-checks.test.ts:32-75`, `assert-extension.test.ts:~128`). The sharedStrings/sheet XML parsing and the deflate-entry extraction are new. Fallback if it grows: owner exports CSV (RESEARCH Q3 alternative), but D-23 settles on reading the xlsx path argument. |
| `--now` clock injection for a CLI check | utility | batch | No existing script takes `--now`; precedent is pure functions with an injected `Date` parameter in core (for example `now` props on `ProvenanceChip`). New flag, trivial. |
| Real (non-synthetic) committed data file at 500 KB | data | file-I/O | Existing committed data are synthetic fixtures under `lib/data/fixtures/`, bundled via dynamic import. A fetched, un-bundled, un-precached static data file is new; the pattern is the sum of `asset()` usage + `precache-filter` + `.prettierignore` + guard notes above. |

## Metadata

**Analog search scope:** `packages/core/src/markets`, `apps/web/src/lib/{data,leads,analytics,features/{renter/fair-rent,investor/analyzer,shared/{data,markets}},seo,testing,content/trust}`, `apps/web/src/routes/(marketing)/legal`, `apps/web/tests/e2e` (+ `support`, `helpers`, `investor`), `scripts/` (+ `lib/`), `tooling/vitest`, `eslint.config.js`, `package.json`, `.github/workflows/ci.yml`, `.prettierignore`, `docs/`.
**Files scanned:** about 70 read or grepped.
**Pattern extraction date:** 2026-12-17
