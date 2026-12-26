# Phase 30: FMR Consumers - Pattern Map

**Mapped:** 2026-12-25
**Files analyzed:** 17 (6 new, 11 modified)
**Analogs found:** 17 / 17 (all in-repo; no "no analog" files)

All paths are relative to `apps/web/src/lib/` unless they start with `packages/`, `apps/web/tests/` or `docs/`.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `features/shared/fmr/FmrBenchmark.svelte` (mod) | component (state owner) | request-response, lazy fetch | itself (fmr.json effect) | exact |
| `features/shared/fmr/FmrView.svelte` (mod) | component (pure view) | transform | itself | exact |
| `features/shared/fmr/copy.ts` (mod) | utility (copy) | transform | itself | exact |
| `features/shared/fmr/history-copy.ts` (new) | utility (copy) | transform | `features/shared/fmr/copy.ts` | exact |
| `features/shared/fmr/FmrHistory.svelte` (new) | component (table) | lazy fetch, transform | `SnapshotReport.svelte` `table` snippet + `FmrView.svelte` | role-match |
| `features/shared/fmr/smallArea.ts` (new, optional) | utility (pure mapping) | transform | `rentByBedroomRows` in `SnapshotReport.svelte` module script, `fmrPlan` in core | role-match |
| `features/studio/snapshot/fmr-block.ts` (new) | utility (pure builder) | transform | `features/studio/snapshot/build-record.ts` (`copySample`, `seriesOf`) | role-match |
| `features/studio/snapshot/SnapshotFmrBlock.svelte` (new) or inline | component | transform | `SnapshotReport.svelte` sections + `table` snippet | exact |
| `features/studio/snapshot/SnapshotReport.svelte` (mod) | component | transform | itself | exact |
| `features/studio/snapshot/report-copy.ts` (mod) | utility (copy) | transform | itself (`SHORT_LABEL`, `dataSourcesSentence`) | exact |
| `features/studio/snapshot/SnapshotSectionToggles.svelte` (mod) | component | CRUD (form state) | itself (`SECTION_ROWS`) | exact |
| `features/studio/snapshot/build-record.ts` (mod) | utility | transform | itself | exact |
| `features/studio/snapshot/SnapshotBuilder.svelte` (mod, `save()`) | component | request-response | itself (`save()` lines 334-392) | exact |
| `features/studio/snapshot/save-gate.ts` (mod, check only) | utility | transform | itself (`parseChoices`) | exact |
| `storage/studio/types.ts` + `storage/studio/tables.ts` (mod) | model | CRUD | `listingsSample` handling (`listingsSampleViolations`) | exact |
| `features/studio/fixtures/sample-snapshot.ts` (mod) | fixture | transform | itself (`buildSnapshotRecord` call) | exact |
| `content/trust/claims.ts` (mod, `HUD_FILE_ROW`) | config (copy) | transform | itself | exact |
| `apps/web/tests/e2e/hud-fmr.spec.ts` (mod) + `FmrBenchmark.browser.test.ts` (mod) + new `FmrHistory.browser.test.ts` | test | request-response | the existing files | exact |

## Pattern Assignments

### `features/shared/fmr/FmrBenchmark.svelte` (component, lazy fetch)

**Analog:** itself. Extend; do not rewrite.

**Imports + loader injection pattern** (lines 6-34). Loaders are props with defaults so tests stub them:
```typescript
import { federalFiscalYear, fmrPlan, lookupFmr, type FmrData, type FmrLookup } from '@tran/core/markets';
import { loadHudFmr, loadSampleFmr } from '#lib/data/index.ts';
import FmrView, { type FmrViewState } from './FmrView.svelte';
let { zip, bedrooms, sample, heading = 'h3', class: cls = '',
      load = loadHudFmr, loadSample = loadSampleFmr, now = new Date() }: {...} = $props();
```
Add named imports `loadHudSafmr`, `needsSafmr`, `lookupSmallArea` and a `loadSafmr = loadHudSafmr` prop (named imports only, never `import *`; keeps `loadHistory` out of the eager graph). `loadHudSafmr` and `loadHudHistory` are already exported from `#lib/data/index.ts`.

**Async effect with in-flight guard and failure flag** (lines 38-67). Copy this shape for safmr: `inflight.safmr`, `$state` `safmr: SafmrData | null`, `$state` `safmrFailed`. Loader resolves `null` on failure (not throw), so the `.then` maps `null` to `safmrFailed = true`:
```typescript
const inflight = { real: false, sample: false };
$effect(() => {
  const p = plan;
  if (p.kind !== 'lookup') return;
  const source = p.source;
  if ((source === 'real' ? real : fake) !== null || inflight[source]) return;
  inflight[source] = true;
  failed = null;
  (source === 'real' ? load() : loadSample(federalFiscalYear(now))).then(
    (d) => { inflight[source] = false; failed = null; ... },
    () => { inflight[source] = false; failed = source; }
  );
});
```
New safmr effect: run only when `plan.kind === 'lookup' && plan.source === 'real' && real !== null && needsSafmr(real, plan.zip) && safmr === null && !safmrFailed && !inflight.safmr`. Sample mode never enters it (RESEARCH Pitfall 1, UI-SPEC sample rule). Try again = set `safmrFailed = false` (the effect re-runs; loader already cleared its memo).

**View derivation (late-response rule)** (lines 69-90): `$derived.by` over the CURRENT plan plus held data. Keep `{kind:'unknown'}` etc. as is; add kinds `safmr`, `metro-fallback`, `small-loading`, `safmr-failed`. Gate: if `needsSafmr && safmr === null` then `safmrFailed ? 'safmr-failed' : 'small-loading'` (small-loading carries the `lookupFmr` metro figure); only a loaded `SafmrData` goes to `lookupSmallArea` (never call it with `null` for a failed load, that is the D-07 violation).
```typescript
const found: FmrLookup = lookupFmr(data, plan.zip, plan.column);
return found.kind === 'area' ? { kind: 'figure', source: plan.source, fiscalYear: found.fiscalYear,
  areaName: found.areaName, column: found.bedrooms, rentDollars: found.rentDollars } : { kind: found.kind };
```
Core API (`packages/core/src/markets/fmr.ts` lines 167-221): `lookupSmallArea(fmr, safmr, zip, column)` returns `safmr | metro-fmr-only | spans | not-on-file`; `needsSafmr(fmr, zip)` is true for ZIPs absent from `fmr.zips`; `historyRows(history, areaCode, fmr.fiscalYear)` returns `[]` on year mismatch or unknown area. History area code: `metro.areaCode` (kind `safmr`, may be null: then no history control) or `areaCode` (kind `metro-fmr-only`).

---

### `features/shared/fmr/FmrView.svelte` (component, pure view)

**Analog:** itself.

**State union** (module script lines 6-19). Add kinds to the union, do not add flags. Keep the existing `data-fmr-state` values stable (`figure`, `over`, `spans`, `unknown`, `loading`, `none`; asserted by `hud-fmr.spec.ts` and `fmr.ssr.test.ts`); new states use new values or `data-fmr-kind`.

**Figure-line split** (lines 76-90): the bold run is found with `lastIndexOf` on `${amount} a month`. `FMR_LINE_SAFMR` can reuse this builder; `FMR_AREA_LINE` has no bold run so it needs its own plain `<p>` (UI-SPEC Part 1).
```typescript
const full = sample ? fmrLineSample(parts) : fmrLineHud(parts);
const bold = `${amount} a month`;
const at = full.lastIndexOf(bold);
return { before: full.slice(0, at), bold, after: full.slice(at + bold.length) };
```

**Announcer de-dup** (lines 106-116). The `spoken` derivation must include the new settled lines (Small Area line, `safmr-failed`), never `small-loading`:
```typescript
const spoken = $derived(figure ? figure.before + figure.bold + figure.after : view.kind === 'loading' ? '' : stateLine);
let lastSpoken = '';
$effect(() => { if (spoken === lastSpoken) return; lastSpoken = spoken; if (spoken) announce(spoken); });
```

**Markup anatomy** (lines 119-185): `data-fmr-line` region with `aria-busy` and `min-h-*` reserve while loading (line 143-147); caveat `<p data-fmr-caveat>`; `<details>` note. Insert the area line, fallback note and history control between the line region and the caveat per UI-SPEC reading order. Reuse the existing class constants `SUMMARY` (history control styling), `LINE`, `HEADING`, `TAG`.
```svelte
<div data-fmr-line aria-busy={view.kind === 'loading' ? 'true' : undefined}
     class={view.kind === 'loading' ? 'min-h-28 sm:min-h-14' : ''}>
```
Retry button: use `Button` from `#lib/features/shared/data/platform-ui.ts` (outline variant, `min-h-11`); focus moves to the `tabindex="-1"` `data-fmr-line` region before unmount. Banned in `[data-fmr]`: `appraisal|value|%|above|below|higher|lower|more than|less than`; and the phrase "fair rent" is banned in the FMR scope (heading "Fair Market Rent" is fine).

---

### `features/shared/fmr/copy.ts` and new `history-copy.ts` (utility, copy)

**Analog:** `features/shared/fmr/copy.ts` (lines 1-51).

Exported constant strings plus small builders that take a parts object; pinned by `copy.test.ts`. New builders follow `tail`/`fmrLineHud`:
```typescript
export type FmrLineParts = { fy: number; area: string; column: FmrColumn; amount: string };
const tail = (p: FmrLineParts) =>
  `${fyLabel(p.fy)}, ${p.area}, ${bedsLabel(p.column)}: ${p.amount} a month including utilities`;
export const fmrLineHud = (p: FmrLineParts): string => `HUD Fair Market Rent, ${tail(p)}`;
```
Add `FMR_LINE_SAFMR`, `FMR_AREA_LINE`, `FMR_FALLBACK_NOTE`, `FMR_SMALL_LOADING`, `FMR_SMALL_FAILED`, `FMR_RETRY` here (exact strings in 30-UI-SPEC Part 1). History strings go in `history-copy.ts` so they ship only with `FmrHistory` (route-budget rule, RESEARCH Pitfall 6). Reuse `bedsLabel`/`fyLabel`.

---

### `features/shared/fmr/FmrHistory.svelte` (new, component, lazy)

**Analog:** `features/studio/snapshot/SnapshotReport.svelte` `table` snippet (lines 244-276) for table markup; `FmrView.svelte` for block classes and announce; `FmrBenchmark.svelte` for the loader effect.

**Table markup to copy** (real table, caption, scoped headers):
```svelte
<table class="w-full border-collapse text-base leading-[1.6] text-foreground">
  <caption class="pb-2 text-left text-label text-muted-foreground">{caption}</caption>
  <thead><tr>
    <th scope="col" class="border-b border-border px-3 py-2 font-semibold ...">{col}</th>
  </tr></thead>
  <tbody>
    <tr class="border-b border-border last:border-b-0">
      <th scope="row" class="px-3 py-2 text-left font-normal">{row.label}</th>
      <td class="px-3 py-2 text-right tabular-nums">{cell}</td>
```
Adapt to UI-SPEC Part 2: 14px (`text-label`), `px-2 py-2`, `min-w-[30rem]` inside `role="region" tabindex="0" aria-label` `overflow-x-auto` wrapper, gap row as one `<td colspan="5">`, selected column via 600 weight + `border-b-2 border-foreground` + `sr-only` suffix. Loaded from `FmrView`/`FmrBenchmark` with `await import('./FmrHistory.svelte')` in the click handler (never a static import). Data: `loadHudHistory()` then `historyRows(history, areaCode, fmr.fiscalYear)`; `[]` renders `FMR_HISTORY_EMPTY`, never an empty table; `null` renders failed + Try again. Currency via `usd(rent * 100)` (`@tran/core/format`).

---

### `features/studio/snapshot/fmr-block.ts` (new, pure builder)

**Analog:** `features/studio/snapshot/build-record.ts`.

Pure, no `#lib/data` import, no network, no Dexie (header comment lines 1-8). Rebuild the value key by key so only whitelisted fields reach the record (`copySample`, lines 59-74):
```typescript
function copySample(s: AggregatedSample): AggregatedSample {
  return { kind: s.kind, seenAt: s.seenAt, total: s.total,
    byBedroom: s.byBedroom.map((r) => ({ beds: r.beds, count: r.count, ... })) };
}
```
`buildFmrBlock(fmr, safmr, zip, source)` calls `lookupSmallArea` five times (columns 0-4) and returns the discriminated union from RESEARCH (`kind: 'safmr' | 'metro' | 'spans' | 'not-on-file' | 'unavailable'`, `rents: [5 ints] | null`, `metro: {areaName, rents} | null`, `fiscalYear`, `zip`, `source`). Avoid key names in `FORBIDDEN_SNAPSHOT_KEYS` (`raw`, `response`, `logo`, `photos`, ...). Fetching lives in the caller (`SnapshotBuilder.save()` or a small loader wrapper), not here. Share the view-state mapping with `smallArea.ts` so app and report wording cannot drift (D-13).

---

### `features/studio/snapshot/build-record.ts` (mod)

**Analog:** itself. Add optional `fmr?: SnapshotFmr | null` to `BuildSnapshotArgs` (lines 24-40) and set `...(args.fmr ? { fmr: copyFmr(args.fmr) } : {})` on the record so an absent value leaves the key off (old-snapshot shape). Do NOT pass `fmr` to `buildSnapshotMetrics(args.stats)` (line 87) or any prompt builder (D-18). Result goes through `deepFreeze(record)` (line 112); keep the value structured-clone-safe (`addSnapshot` clones).

---

### `storage/studio/types.ts` and `storage/studio/tables.ts` (model, privacy whitelist)

**Analog:** `listingsSample` handling.

`types.ts` lines 26-33: append `'hudFmr'` to `SNAPSHOT_SECTION_KEYS` (after `'domInventory'`, before `'marketNotes'`; order = report order). Add `fmr?: SnapshotFmr` to `SnapshotRecord` (lines 65-82) and export the `SnapshotFmr` type here (dependency-free types file).

`tables.ts` lines 47-62: add `'fmr'` to `SNAPSHOT_RECORD_KEYS` (otherwise `addSnapshot` throws `SnapshotPrivacyError` and backup import rejects). Optional cheap shape guard modeled on `listingsSampleViolations` (lines 96-108):
```typescript
function listingsSampleViolations(s: unknown): string[] {
  if (s === null) return [];
  if (!isPlainObject(s)) return ['listingsSample:not-object'];
  const out = extraKeys(s, AGGREGATED_SAMPLE_KEYS).map((k) => `listingsSample.${k}`);
  ...
```
Called from `snapshotViolations` line 140. No Dexie version bump (non-indexed property; whole-object rows).

---

### `features/studio/snapshot/SnapshotSectionToggles.svelte` (mod)

**Analog:** itself (lines 17-69).

Add the seventh `SECTION_ROWS` entry between `domInventory` and `marketNotes` (rows are `{ key, title, description }`, lines 31-56). `DEFAULT_INCLUDE` spreads `SNAPSHOT_SECTION_KEYS` so the new row is ticked by default for free. `DATA_SECTION_KEYS` is "all except marketNotes" (lines 60-62), so `hudFmr` counts as a data section (UI-SPEC A1). Also update the "six report sections" doc comment (line 25) and every test asserting six rows (`snapshot-components.test.ts`, `save-gate.test.ts`, `build-record.test.ts`, `snapshot-report.test.ts`, `boundaries.test.ts`; grep `six|6` in `tests/e2e/snapshot-builder.spec.ts`).

**`save-gate.ts` `parseChoices`** (lines 145-162) filters stored sections through `SNAPSHOT_SECTION_KEYS`; an old draft restores without `hudFmr` (unticked). No code change expected; add a test.

---

### `features/studio/snapshot/SnapshotBuilder.svelte` `save()` (mod)

**Analog:** itself, lines 363-392. Build the FMR block inside the existing `try`, before `buildSnapshotRecord`; a failure there must yield `kind: 'unavailable'` and still save:
```typescript
saving = true; saveFailed = false;
try {
  const id = crypto.randomUUID();
  const record = buildSnapshotRecord({ id, now: ..., zip: loaded.zip, ...,
    options: { eho: include.eho, tranFooter: include.tranFooter, sections: include.sections },
    profile: recordProfile, sample: loaded.source === 'sample' });
  const { addSnapshot } = await import('#lib/storage/studio/snapshots-repo.ts');
  await addSnapshot(record);
```
Use the same lazy `await import(...)` style (lines 234, 381) for the fmr builder/loaders; only fetch when `include.sections.includes('hudFmr')`. Sample (`loaded.source === 'sample'`) builds a `source: 'sample'` block from sample data, no HUD fetch. Wrap fetches in their own try/catch so a rejected load maps to `unavailable` rather than flipping `saveFailed`.

---

### `features/studio/snapshot/SnapshotReport.svelte` + new `SnapshotFmrBlock.svelte` (component)

**Analog:** `SnapshotReport.svelte` sections (lines 153-177) and `table` snippet (lines 244-276).

Section pattern to copy, with the guard from UI-SPEC (`on.has('hudFmr') && record.fmr` plus shape check, malformed `fmr` omits the block, never throws):
```svelte
{#if on.has('domInventory')}
  <section aria-labelledby="snap-dom-inventory" data-snap-section="domInventory">
    <h2 id="snap-dom-inventory" class="mb-3 text-base leading-[1.6] font-semibold">Days on market and inventory</h2>
    {@render table(`...caption...`, ['', ...DOM_COLUMNS], domInventoryRows(record.metrics))}
  </section>
{/if}
```
Insert the HUD section after this block (line 177), before the listings summary. The `table` snippet is local to `SnapshotReport.svelte`; either keep the HUD section inline and reuse it, or pass rows into a new component and duplicate minimal markup. Row builders are exported from the module script (`rentByBedroomRows`, `domInventoryRows`, lines 10-26): add `hudFmrRows(fmr)` the same way (`{label, cells: string[]}[]`, `usd(n * 100)`). Wrap in `print-keep` per UI-SPEC. The studio banned-terms gate bans the case-sensitive acronym `CMA` in `features/studio/`; write "comparative market analysis" (as `report-copy.ts` line 12 does).

---

### `features/studio/snapshot/report-copy.ts` (mod)

**Analog:** itself. Verbatim constants plus builders over the frozen record; ASCII-only source (header line 5). Add `SNAPSHOT_FMR_*` constants (UI-SPEC Part 3 table). Extend `dataSourcesSentence` (lines 63-82), which appends clauses conditionally:
```typescript
const s = r.listingsSample;
if (s) { out += ` The active listings summary uses ...`; }
if (r.sample) out += ' All figures and agent details in this sample report are made up.';
```
Add a HUD clause only when `r.fmr && r.options.sections.includes('hudFmr')` and `r.fmr.source === 'hud'` and kind is a figure kind (not `sample`, not `unavailable`). Mirror `notesPrinted(r)` (lines 45-51) with an `fmrPrinted(r)` helper that also validates shape.

---

### `features/studio/fixtures/sample-snapshot.ts` (mod)

**Analog:** itself, lines 160-183. `SAMPLE_SNAPSHOT_RECORD = buildSnapshotRecord({...})`; `sections: [...SNAPSHOT_SECTION_KEYS]` will auto-include `hudFmr`, so pass a sample `fmr` (`source: 'sample'`, invented figures) or the toggle prints nothing in the keyless demo (UI-SPEC A2).

---

### `content/trust/claims.ts` `HUD_FILE_ROW` (mod)

**Analog:** itself, lines 119-125. Currently names only `fmr.json`; update `host`, `when`, `seeIt` to cover `safmr.json` (shown automatically when a ZIP needs it) and `history.json` (when the user opens past years). `trust/` has about 2 KB gz headroom, so keep the edit to a few dozen bytes and re-run `pnpm budget:assert`. Update trust unit tests that pin the row.

---

### Tests

**`apps/web/tests/e2e/hud-fmr.spec.ts`** (mod). Analog: itself.
- Stub pattern (lines 39-82): glob `**/data/hud-fmr/fmr.json`, counts requests, `route.fulfill` JSON. Add stubs for `safmr.json` (delta-encoded wire shape: `zips` deltas, `rents` row-delta `v = (i % 5 === 0 ? 0 : prev) + step`, `multi` as indexes) and `history.json` (`years` ascending ending at `fiscalYear`, 5 rents per area-year, all-zero tuple = gap). `STUB_FILE.noSmall` is `[0, 1]` today (lines 54-61), so at least one area must leave `noSmall` for safmr to be requested; keep existing "exactly one fmr.json" tests green or adapt deliberately.
- D-22: assert `new URL(req.url()).search === ''` and pathname suffix (BASE_PATH-safe) for each of the three files; `history.json` count 0 before pressing "Show past years", 1 after, 1 after reopen; `safmr.json` never for a `noSmall` ZIP and never in sample mode.
- Helpers to reuse: `expectHydrated` (before first interaction), `expectNoAxeViolations`, `expectNoHorizontalScroll`, `fmrText`, `JUDGMENT`/`COMPARISON` regexes (lines 42-44), `countRequests`.

**`features/shared/fmr/FmrBenchmark.browser.test.ts`** (mod). Analog: itself. In-memory stub loaders passed as props (`load`, `loadSample`), `deferred()` helper for loading states, `settle(container, state)` via `vi.waitFor`. Add a `loadSafmr` stub prop. Stub fixtures must use one consistent `fiscalYear` (2027 here) or every ZIP collapses to `not-on-file` (RESEARCH Pitfall 2); add one deliberately mismatched case.
```typescript
const state = (c: Element) => c.querySelector('[data-fmr]')?.getAttribute('data-fmr-state') ?? null;
const settle = (c: Element, want: string) => vi.waitFor(() => expect(state(c)).toBe(want));
```

**New `FmrHistory.browser.test.ts`**: copy the same harness (vitest-browser-svelte `render`, `axeViolations` from `#lib/testing/axe.ts`).

## Shared Patterns

### Late data responses are safe
**Source:** `FmrBenchmark.svelte` lines 44-46, 69-90. Hold fetched files in `$state`; derive the view from the CURRENT plan plus held data. Never key an async continuation to an old ZIP. Apply to safmr and history.

### Loader contract (memoised, null on failure, constant URL)
**Source:** `data/hud/loadSafmr.ts` lines 38-57 and `loadHistory.ts` lines 35-54. Failure resolves `null` and clears the memo, so retry is just calling again. The component maps `null` to its own failed state; never pass `null` to `lookupSmallArea` as an answer. Tests use `resetHudSafmrMemo` / `resetHudHistoryMemo`.

### Polite announcements
**Source:** `FmrView.svelte` lines 106-116 (`announce` from `#lib/components/a11y/announcer.svelte.ts`). Settled lines only, de-duplicated; never loading.

### Sample mode avoids `not-on-file`
`sampleFmrData` has no `noSmall`, so `lookupSmallArea(sample, null, ...)` returns `not-on-file`. Keep sample on `lookupFmr` (metro-only), skip safmr and history entirely, request nothing (RESEARCH Pitfall 1).

### Banned-terms scopes
`shared/fmr/` (renter + investor lists, "fair rent" phrase) applies to `FmrHistory.svelte`, `history-copy.ts`, `smallArea.ts`. `features/studio/` bans the acronym `CMA`. Spec/test files are excluded. Run `pnpm banned`.

### Frozen record rules
**Source:** `tables.ts` lines 47-143 and `build-record.ts` lines 42-48. Whitelisted top-level keys, `FORBIDDEN_SNAPSHOT_KEYS` anywhere forbidden, deep-frozen, clone-safe. Old rows without `fmr` / `hudFmr` must open and render unchanged. A backup exported from the new build and imported into an older build would fail on the unknown `fmr` key (note, not a blocker).

## No Analog Found

None. Closest to new ground: the retry-with-focus-handoff control (no existing "Try again that moves focus to a `tabindex=-1` region" in the files read; follow UI-SPEC Interaction table and the `Button` from `#lib/features/shared/data/platform-ui.ts`).

## Metadata

**Analog search scope:** `apps/web/src/lib/features/shared/fmr`, `features/studio/snapshot`, `features/studio/fixtures`, `data/hud`, `storage/studio`, `content/trust`, `packages/core/src/markets/fmr.ts`, `apps/web/tests/e2e/hud-fmr.spec.ts`
**Files scanned:** about 20 read, plus greps over `apps/web/src`
**Not verified:** `Button` export name/path in `platform-ui.ts` and the host routes of `FairRentCheck` (take from RESEARCH Open Question 1)
**Pattern extraction date:** 2026-12-25
