# Phase 25: Owned Portfolio - Pattern Map

**Mapped:** 2026-12-16
**Files analyzed:** 41 (new + modified)
**Analogs found:** 41 / 41 (all have an in-repo analog; only the lease-date helper and sample fixture are partial)

All paths are relative to the repo root. `W` = `apps/web`, `WL` = `apps/web/src/lib`.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `packages/core/src/finance/portfolio.ts` (+ `.test.ts`, export in `finance/index.ts`) | utility (pure math) | transform | `packages/core/src/finance/analyze.ts` + `sensitivity.ts` | exact |
| `WL/features/investor/portfolio/tables.ts` | config (stores + backup list) | CRUD | `WL/features/investor/deals/tables.ts` | exact |
| `WL/features/investor/portfolio/schema.ts` | model (zod/mini) | CRUD | `WL/features/investor/deals/schema.ts` | exact |
| `WL/features/investor/portfolio/portfolioRepo.ts` (+ test) | service/repo | CRUD (tombstone) | `WL/features/investor/deals/dealsRepo.ts` (+ `dealsRepo.test.ts`) | exact |
| `WL/features/investor/portfolio/owned.ts` | utility | transform | `WL/features/investor/deals/deals-view.ts` | role-match |
| `WL/features/investor/portfolio/portfolio-form.ts` | utility | transform | `WL/features/agent/crm/quick-add.ts` (validate -> firstInvalid) and `form-model.test.ts` style | role-match |
| `WL/features/investor/portfolio/dates.ts` | utility | transform | `WL/features/agent/dates.ts` (copy, do not import: portal boundary) | role-match |
| `WL/features/investor/portfolio/copy.ts` | config (strings) | n/a | `WL/features/investor/overview/overview-counts.ts` (`OVERVIEW_LOADING`, `overviewLines`) | role-match |
| `WL/features/investor/portfolio/fixtures/sample-portfolio.ts` | fixture | n/a | `WL/features/agent/fixtures/sample-contacts.ts`, `WL/data/fixtures/sample-metros.ts` | role-match |
| `WL/features/investor/portfolio/PortfolioPage.svelte` | component (page body) | request-response, live query | `WL/features/investor/deals/DealsList.svelte` | exact |
| `.../PropertyCard.svelte` | component | render | `WL/features/investor/deals/DealCard.svelte` | exact |
| `.../PropertyDialog.svelte`, `UnitRows.svelte` | component (form) | CRUD | `WL/features/agent/crm/QuickAddDialog.svelte` | role-match |
| `.../TotalsStrip.svelte`, `LeaseEnds.svelte` | component | render | `DealCard.svelte` `<dl>` metrics block | partial |
| Undo line | component | event | `WL/features/investor/analyzer/SensitivityUndo.svelte` (import as is) | exact |
| `W/src/routes/(app)/investor/portfolio/+page.svelte` | route | request-response | `W/src/routes/(app)/investor/deals/+page.svelte` | exact |
| `WL/storage/db.ts` | config | schema | itself, `version(7)` block | exact |
| `WL/storage/backup-registry.ts` | config | batch | itself, `DEFAULT_TABLES` | exact |
| `WL/storage/db.test.ts`, `studio/studio-storage.test.ts:117`, `backup-registry.test.ts`, `backup.test.ts`, `repo.test.ts`, `data/schema-registry.test.ts` (verify only) | test | n/a | themselves (version pins and list) | exact |
| `WL/features/investor/nav.ts` | config | n/a | itself | exact |
| `WL/features/investor/overview/overview-counts.ts`, `InvestorOverview.svelte`, `W/src/routes/(app)/investor/+page.svelte`, `overview-counts.test.ts` | service + component | read | themselves | exact |
| `WL/features/investor/deals/DealCard.svelte`, `DealsList.svelte`, `routes/(app)/investor/deals/+page.svelte` | component | render | themselves | exact |
| `W/tests/e2e/routes.ts`, `investor/routes.spec.ts`, `investor/sweep.spec.ts`, `investor/overview.spec.ts`, `backup-roundtrip.spec.ts`, `support/seed-all.ts`, `privacy-shared-origin.spec.ts` | test/e2e | n/a | themselves | exact |
| `scripts/assert-csp.mjs`, `scripts/assert-csp.test.ts` | config/test | n/a | themselves (`EXPECTED_PAGES`) | exact |
| `README.md` Routes table, Backups paragraph, Investor list | doc | n/a | itself | exact |
| `W/src/routes/(marketing)/legal/privacy/+page.svelte` | route (copy) | n/a | itself | exact |

## Pattern Assignments

### `packages/core/src/finance/portfolio.ts` (utility, transform)

**Analog:** `packages/core/src/finance/analyze.ts` (read lines 1-110). Header comment states the conventions to repeat.

Imports and `ratio` helper (analyze.ts 15-23):
```ts
import { monthlyPayment } from './amortization.js';
import { lineMonthlyCents, type LineContext } from './expenses.js';
import { mulBps } from './money.js';
import type { DealAnalysis, DealInputs, MissingInput } from './types.js';
const ratio = (num: number, den: number): number | null => (den === 0 ? null : num / den);
```
Use `.js` suffixes, import `analyze`, `DealInputs`, `ExpenseLine`, `MAX_CENTS`, `divRoundHalfAway` from `./analyze.js` / `./types.js` / `./money.js`. Add `export * from './portfolio.js';` in `finance/index.ts` (line 18 style).

Formulas to mirror exactly (analyze.ts 78, 94):
```ts
const cashFlowMonthly = paymentMonthly === null ? null : noiMonthly - paymentMonthly;
else dscr = ratio(noiAnnual, paymentMonthly * 12);   // payment 0 -> null 'no-loan'
```
Feed `analyze()` an all-cash shell (RESEARCH Q1a): `priceCents = value estimate`, `rentCents = occupied rent`, `financing: { kind: 'cash' }`, no `vacancy` line. Do NOT call `validateDealInputs` (demands vacancy line). Cap rate comes from analyze.ts:83; cash flow and DSCR are the only new formulas.

Date math: `Date.UTC` day numbers (RESEARCH Q8), `isIsoDate`/`addDays` from `@tran/core/crm`. `today` always injected.

**Test analog:** `packages/core/src/finance/sensitivity.test.ts` lines 1-30: vitest, `fast-check` (`fc`, `RUNS = { numRuns: 500 }`), `allFinite` helper, `REFERENCE_CASES`. Assert worked example against a live `analyze()` call.

---

### `WL/features/investor/portfolio/tables.ts` (config, CRUD)

**Analog:** `WL/features/investor/deals/tables.ts` (read in full, 63 lines).

Header + imports (lines 1-11): dependency-free apart from zod schemas; `import type { TranDb } from '#lib/storage/db.ts'; import type { Table } from 'dexie';` then the record schema from `./schema`.

Stores and backup list (lines 26-31, 43-60, 62):
```ts
export const INVESTOR_STORES = Object.freeze({
	[DEALS_TABLE]: 'id, updatedAt, deletedAt',
	...
});
interface RecordValidator { safeParse(value: unknown): { success: boolean }; }
export const INVESTOR_BACKUP_TABLES: readonly { readonly name: string; readonly label: string; readonly schema: RecordValidator; }[] = Object.freeze([
	Object.freeze({ name: DEALS_TABLE, label: 'Saved deals', schema: dealRecordSchema }),
	...
]);
export const dealsTable = (db: TranDb): Table<DealRecord, string> => db.deals;
```
Copy to: `PORTFOLIO_TABLE = 'portfolio'`, `PORTFOLIO_STORES = Object.freeze({ portfolio: 'id, updatedAt, deletedAt' })`, `PORTFOLIO_RECORD_SCHEMA_VERSION = 1`, `PORTFOLIO_BACKUP_TABLES` with label `'Owned properties'` (must equal the e2e `LABELS` entry), `portfolioTable(db)`.

---

### `WL/features/investor/portfolio/schema.ts` (model, CRUD)

**Analog:** `WL/features/investor/deals/schema.ts` (read in full).

Imports (5-8): `import * as z from 'zod/mini'; import type { Syncable } from '@tran/core'; import type { DealInputs } from '@tran/core/finance';` Add `MAX_CENTS`.

Reusable pieces to import, not redefine: `PROPERTY_TYPES`, `PropertyType`, `dealInputsSchema` (line 87, for `atPurchase`).

Copy these local helpers (53-56, 127-135) verbatim since they are not exported (either export from deals/schema or re-declare):
```ts
const cents = z.number().check(z.int(), z.gte(0));   // portfolio: add z.lte(MAX_CENTS)
const bps = z.number().check(z.int(), z.gte(0), z.lte(10_000));
const isoDate = z.iso.datetime();
const syncableShape = {
	id: z.string().check(z.uuid()),
	ownerId: z.literal('local'),
	createdAt: isoDate, updatedAt: isoDate,
	deletedAt: z.optional(isoDate),          // omitted on live rows, never null
	schemaVersion: z.number().check(z.int(), z.positive())
};
export const dealRecordSchema = z.object({ ...syncableShape, ...dealDataSchema.def.shape, analyzerVersion: z.number().check(z.int(), z.positive()) });
```
Expense line union (70-85) is the model for `ownedExpenseLine`, with `kind` enum minus `'vacancy'`. Calendar dates use `z.iso.date()` (not `z.iso.datetime()`). Unit list `.check(z.minLength(1), z.maxLength(50))`; unit rent `lte(100_000_000)`.

---

### `WL/features/investor/portfolio/portfolioRepo.ts` (service, CRUD with tombstone)

**Analog:** `WL/features/investor/deals/dealsRepo.ts` (read in full, 149 lines).

Imports (11-18): `newSyncable, tombstone` from `@tran/core`; `getDb, type TranDb` from `#lib/storage/db.ts`; `live` from `#lib/storage/live.svelte.ts`; `META` from `#lib/storage/meta.ts`.

Factory + pickData + save (42-67):
```ts
const isLive = (d: DealRecord) => d.deletedAt === undefined;
function pickData(d: DealData): DealData { return { name: d.name, ... }; }  // allowlist
export function createDealsRepo(db: TranDb, o: DealsRepoOptions = {}): DealsRepo {
	const now = o.now ?? (() => new Date());
	const uuid = o.uuid ?? (() => crypto.randomUUID());
	const table = () => dealsTable(db);
	const save = async (rec) => { dealRecordSchema.parse(rec); await table().put(rec); return rec; };
```
Create with firstRecordAt (70-84), REQUIRED (Pitfall B, reminder never fires otherwise):
```ts
return db.transaction('rw', [table(), db.meta], async () => {
	const at = now();
	const rec = { ...newSyncable({ id: uuid(), now: at, schemaVersion: INVESTOR_RECORD_SCHEMA_VERSION }), ...pickData(data), analyzerVersion: ANALYZER_VERSION };
	await save(rec);
	if (!(await db.meta.get(META.firstRecordAt))) {
		await db.meta.put({ key: META.firstRecordAt, value: at.toISOString() });
	}
	return rec;
});
```
Update (86-101): re-read existing, throw `Error('deal-not-found')` if missing/tombstoned, rebuild with `existing.id/ownerId/createdAt/schemaVersion`. For portfolio also carry `atPurchase` and `sourceDealId` from `existing` (D-15).
Delete (115-124): `table().put(tombstone(existing, at))`. Portfolio returns the prior row and adds `restoreProperty(prior, now)` that puts `{...prior, updatedAt: now}` with `deletedAt` omitted.
Singleton + live (128-148): `getDealsRepo()` lazy instance, thin exported wrappers, and
```ts
export function dealsLive(): { readonly current: DealRecord[] | undefined } {
	return live<DealRecord[] | undefined>(() => listDeals(), undefined);
}
```
Callers pass `$state.snapshot(form)` (header lines 8-9).

**Test analog:** `dealsRepo.test.ts` lines 1-56: `fake-indexeddb` (`IDBFactory`, `IDBKeyRange`), `TranDb({ indexedDB, IDBKeyRange }, name)`, `afterEach` closes dbs and calls `_resetBackupRegistry()`, injected clock (`T0`, `at(t)`), never fake timers. Keep free of `performance.now`/raised timeouts so no lane manifest edit is needed.

---

### `WL/features/investor/portfolio/PortfolioPage.svelte` (component, live list + focus handling)

**Analog:** `WL/features/investor/deals/DealsList.svelte` (read in full).

Loading/empty/list skeleton (105-137, 159-173): `{#if rows === undefined}<p class="mt-4 text-label text-muted-foreground">Loading your investor data…</p>{:else if rows.length === 0}<section aria-labelledby=... data-deals-empty>` with `h2 tabindex="-1" bind:this={emptyHeadingEl}`, then `<ul class="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">` with keyed `{#each ... (row.record.id)}`. Page must also wait for `getDataRuntime().mode` non-null (Pitfall H).

Pending-focus handshake after delete (73-99), port as is:
```ts
let pending = $state<{ ready: (list) => boolean; target: () => HTMLElement | null } | null>(null);
$effect(() => { const list = deals; const p = pending; if (!p || list === undefined || !p.ready(list)) return; pending = null; void tick().then(() => p.target()?.focus()); });
function onDeleting(id) { ... next ?? prev ?? emptyHeadingEl }
```
Per-row analysis is recomputed in a `$derived` (43-45: `deals?.map((record) => ({ record, analysis: analyze(record.inputs) }))`); portfolio does `ownedFigures(p)` from core instead.
Button/link imports (11): `announce, buttonVariants` from `#lib/features/shared/data/platform-ui.ts`. Page chrome: `<div class="mx-auto max-w-page px-6 pt-6 pb-12 md:px-8 md:pb-16"><PortalSubNav label="Investor" items={INVESTOR_NAV} /><h1 class="font-display text-display font-semibold">...`.

Undo line: `WL/features/investor/analyzer/SensitivityUndo.svelte` props `{ message: string | null; onundo?: () => void; id?: string }`, renders `data-undo-status`, `tabindex="-1"`, never auto-dismisses. Move focus to it after Remove.

---

### `WL/features/investor/portfolio/PropertyCard.svelte` (component, render)

**Analog:** `WL/features/investor/deals/DealCard.svelte` (read in full).

Imports (6-18): `resolve` from `$app/paths`, lucide icon default imports (`@lucide/svelte/icons/trash-2`), `NOT_AVAILABLE, pct, ratio, usd` from `@tran/core/format`, `announce, Button, buttonVariants, ConfirmDialog` from platform-ui, `ProvenanceChip`.

Metric formatting and sample chip (42-51):
```ts
const fmt = (v: number | null, f: (n: number) => string) => v === null || !Number.isFinite(v) ? NOT_AVAILABLE : f(v);
const SAMPLE = { source: 'sample', fetchedAt: 0, stale: false } as const;
```
Card markup (89-139): `<article aria-labelledby={headingId} data-...-card={id} data-provenance={sample ? 'sample' : undefined} class="flex h-full flex-col gap-4 rounded-lg border border-border bg-card p-4 shadow-card sm:p-6">`, `h2 tabindex="-1"` heading with id `property-${id}-name`, `<dl class="grid grid-cols-2 gap-4">` with `termCls = 'text-label text-muted-foreground'` and `dd class="font-display text-heading font-semibold text-foreground tabular-nums"`.
Delete flow (52-77): `ConfirmDialog` with `trigger` snippet, `onConfirm={remove}`, `onCloseAutoFocus={restoreFocus}`, `onDeleting?.(id)` before the write, `onDeleteFailed` on error, `announce(...)`. Change body copy: the portfolio has Undo, so do NOT say "can't be undone" (D-28). Sample cards: no Edit/Remove.

**Edit to DealCard.svelte (the "Owned" tag):** add Props `owned?: boolean`. In the actions row (141-170, before `ConfirmDialog`), reuse the eslint-disable resolve pattern (142-152):
```svelte
<!-- eslint-disable svelte/no-navigation-without-resolve -- resolve() plus the deal's ?from= -->
<a href={`${resolve('investor/portfolio/')}?from=${encodeURIComponent(record.id)}`} class={buttonVariants({ variant: 'outline' })}>Mark as owned<span class="sr-only"> {record.name}</span></a>
<!-- eslint-enable ... -->
```
When `owned`, render a text "Owned" badge in the `<header>` (next to the sample chip at line 108) and make the link "Marked as owned" pointing at `resolve('investor/portfolio/')`. Tag must be text, not color only.
**Edit to DealsList.svelte:** Props add `ownedIds?: ReadonlySet<string>`; at line 162 pass `owned={ownedIds?.has(row.record.id) ?? false}`.
**Edit to `routes/(app)/investor/deals/+page.svelte`:** line 9 is `const deals = dealsLive();`; add `const owned = portfolioLive();` and `<DealsList deals={deals.current} ownedIds={ownedDealIds(owned.current ?? [])} />` (line 23). New SSR render test for both states using `render` from `svelte/server` (pattern in `WL/features/shared/nav/nav.test.ts`).

---

### `WL/features/investor/portfolio/PropertyDialog.svelte`, `UnitRows.svelte` (component, form)

**Analog:** `WL/features/agent/crm/QuickAddDialog.svelte` (read lines 1-130).

Imports (7-24): `tick`, `resolve`, `* as Dialog from '#lib/components/ui/dialog/index.js'`, `Textarea from '#lib/components/ui/textarea/index.js'`, `Button, buttonVariants, Input, Label, announce` from platform-ui.
Props and ids (27-49): `open = $bindable(false)`, `const uid = $props.id(); const ids = { name: \`${uid}-name\`, ... }`.
Reset on open (68-80): `$effect(() => { if (!open) return; name = ''; ... errors = {}; pending = false; })`.
Submit flow (111-119): `e.preventDefault(); if (pending) return; const v = validateX(...); errors = v.errors; if (v.firstInvalid) { refs[v.firstInvalid]?.focus(); return; }`.
Duplicate notice (59, 121-130) is the model for the "already in your portfolio" warning (`?from=` with a live row sharing `sourceDealId`): neutral in-dialog notice, saving stays allowed.
Inputs: `MoneyInput`, `PercentInput`, `NumberInput`, `NumericField`, `ExpenseLines.svelte` from `WL/features/investor/analyzer/` (pass lines with vacancy filtered; spike per RESEARCH). Native `<input type="date">` as in `agent/ui/DateField.svelte:29`. Dialog full width on phone via `max-sm:` classes on `Dialog.Content`.

Pure form model `portfolio-form.ts`: strings in, `PortfolioData | errors` out, using `parseMoneyInput`/`parsePercentInput` from `@tran/core/finance`; analog is `quick-add.ts` (`validateQuickAdd` returning `{ errors, firstInvalid }`) and the node-project test style of `form-model.test.ts`. "Mark as owned" prefill: read the deal via `getDeal(id)` in `onMount` from `?from=` (same `?id=` onMount read convention the memo and analyze routes use).

---

### `W/src/routes/(app)/investor/portfolio/+page.svelte` (route)

**Analog:** `W/src/routes/(app)/investor/deals/+page.svelte` (read in full, 24 lines).
```svelte
<script lang="ts">
	import PortalSubNav from '#lib/features/shared/nav/PortalSubNav.svelte';
	import { INVESTOR_NAV } from '#lib/features/investor/nav.ts';
	...
</script>
<svelte:head><title>Saved deals: Tran Real Estate Tools</title><meta name="description" content="..." /></svelte:head>
<div class="mx-auto max-w-page px-6 pt-6 pb-12 md:px-8 md:pb-16">
	<PortalSubNav label="Investor" items={INVESTOR_NAV} />
	<h1 class="font-display text-display font-semibold">Saved deals</h1>
```
Title must be `Portfolio: Tran Real Estate Tools`, h1 `Portfolio` (matches CONTRACT entry in routes.spec.ts). Read `?from=` in `onMount`; no dynamic params. Mode source: `getDataRuntime()` as `routes/(app)/investor/+page.svelte:19` does.

---

### `WL/storage/db.ts` (config, schema)

Edit points: import (lines 16-17 style) `import { PORTFOLIO_STORES } from '#lib/features/investor/portfolio/tables.ts'; import type { PortfolioRecord } from '.../portfolio/schema.ts';`; field after line 64 `snapshots!:` e.g. `portfolio!: Table<PortfolioRecord, string>;` with a `// Phase 25:` comment; after line 86:
```ts
		// Phase 9: studio forms and Market Snapshots (one new block, additive only).
		this.version(7).stores(STUDIO_STORES);
		// Phase 25: owned properties (one new block, additive only).
		this.version(8).stores(PORTFOLIO_STORES);
```
No `.upgrade()`; never edit versions 1-7.

### `WL/storage/backup-registry.ts` (config)

Import beside line 9; append after line 56 (`...STUDIO_BACKUP_TABLES`, add trailing comma) `...PORTFOLIO_BACKUP_TABLES` with a "Phase 25: 'Owned properties' (portfolio)" comment. Not `registerBackupTable()`.

### Pinned tests that change with storage

- `WL/storage/backup-registry.test.ts`: import beside line 13; `DEFAULTS` (17-25) append `...PORTFOLIO_BACKUP_TABLES`; the explicit list in the "replaces the label" test (47-56) append after `...STUDIO_BACKUP_TABLES`.
- `WL/storage/db.test.ts`: `verno` pins at ~lines 36, 41, 80, 111, 157 become 8; names list adds `...Object.keys(PORTFOLIO_STORES)`; add v7->v8 upgrade test modelled on the v6 test at 132-160.
- `WL/storage/studio/studio-storage.test.ts:117`: `verno` 7 -> 8.
- `WL/storage/backup.test.ts`: add INV-14 tests (old file without `portfolio` key previews 0/0 and merge keeps local row; valid row round-trips; bad row throws `BackupError('invalid')`; replace-mode of a pre-phase file clears the table). Reuse `buildEnvelope`/`backupText` helpers there.
- `WL/storage/repo.test.ts` (119-148 pattern): `readReminderInput(db, now).hasRecords === true` with only a portfolio row; tombstone-only gives false.
- `data/schema-registry.test.ts`: no edit, verification gate.
- `W/tests/e2e/support/seed-all.ts`: `BACKUP_STORES` (lines 22-41) add `'portfolio'` after `'snapshots'` and update the "18" comment at line 21 to 19; `SEEDED` (55-81) add `portfolioId: id(12)` and a property name; `buildRows` add one valid row using the `stamp(rowId)` helper (110-116: `{id, ownerId:'local', createdAt, updatedAt, schemaVersion:1}`). `SEEDED_COUNTS` is derived.
- `W/tests/e2e/backup-roundtrip.spec.ts`: add `portfolio: 'Owned properties'` to `LABELS` (~38-57) and a navigation check of `investor/portfolio/`.

---

### Overview (modify)

**Analog:** the files themselves.

`overview-counts.ts` (read in full): add `owned: number` to `OverviewCounts` (11-16); `listPortfolio(): Promise<readonly unknown[]>` to `OverviewSources` (18-25); include it in the `Promise.all` (31-35) and returned object (41-46); add `portfolio` to `overviewLines` return type and body (50-64), e.g. `portfolio: c.owned === 0 ? 'None added yet' : \`${c.owned} owned\``.
`InvestorOverview.svelte`: `OverviewCard.key` union (20) add `'portfolio'`; add a card object (27-49 pattern) `{ key:'portfolio', title:'Portfolio', href: resolve('investor/portfolio/'), linkLabel:'Open portfolio', icon: <lucide> }`; grid class (65) `md:grid-cols-3` -> `md:grid-cols-2 lg:grid-cols-4`; update the "three cards" comment (line 3).
`routes/(app)/investor/+page.svelte`: add `portfolioRepo.ts` to the dynamic import list (~27-31) and `listPortfolio` to the sources object.
Pinned: `overview-counts.test.ts` (`toEqual` of the whole `counts()` object, ~117-210) and `e2e/investor/overview.spec.ts` (card checks).

### Nav (modify)

`WL/features/investor/nav.ts` lines 6-12: insert after Deals
```ts
{ href: '/investor/portfolio/', label: 'Portfolio', match: [] },
```
Pinned: `W/tests/e2e/investor/routes.spec.ts` (link-text list ~95-101 and `CONTRACT` ~31-73 entry `'investor/portfolio/': { h1: 'Portfolio', title: 'Portfolio: Tran Real Estate Tools', current: 'Portfolio' }`). Check 375 px fit in `investor/sweep.spec.ts`.

### Route registries (modify)

- `W/tests/e2e/routes.ts` ~49-57 `INVESTOR_ROUTES`: add `'investor/portfolio/'`.
- `scripts/assert-csp.mjs` ~53-60 `EXPECTED_PAGES` and `scripts/assert-csp.test.ts` ~435-445: add `'investor/portfolio/index.html'`.
- `W/tests/e2e/investor/sweep.spec.ts` ~247-330: add the route to the explicit list.
- `README.md` Routes table (~194-201), Backups paragraph (~160-166), Investor list (~256-274).
- Privacy (`W/src/routes/(marketing)/legal/privacy/+page.svelte` lines ~39-40, ~78, ~103, `updated=` attr) and the pinned sentence in `W/tests/e2e/privacy-shared-origin.spec.ts:26`; also grep-check `BackupExport.svelte:64`, `StorageSection.svelte:45`, `ForgetAllDialog.svelte:42`, `ImportPreview.svelte:46` for pinned strings before editing.

---

## Shared Patterns

### Syncable record + tombstone
**Source:** `dealsRepo.ts` 70-84, 115-124 and `schema.ts` 127-135. Apply to: portfolio schema, repo, seed row, restore. `deletedAt` omitted on live rows, never null.

### Live query in templates
**Source:** `dealsRepo.ts` 146-148 (`live<T | undefined>(() => list(), undefined)`, `current` undefined until first resolve). Apply to: portfolio page, deals page owned tag, overview.

### Platform UI barrel
**Source:** `#lib/features/shared/data/platform-ui.ts` (`announce, Button, buttonVariants, ConfirmDialog, Input, Label`). Apply to every new component. Internal links: `resolve('investor/portfolio/')` plus the `<!-- eslint-disable svelte/no-navigation-without-resolve -->` comment when appending a query string (`DealCard.svelte` 142-152).

### Portal boundary
Investor code cannot import `features/agent` (ESLint). Use `SensitivityUndo.svelte`; write local `dates.ts`; reuse `@tran/core/crm` `isIsoDate`/`addDays`.

### Display formatting
`@tran/core/format` (`usd`, `pct(v, 1)`, `ratio(v, 2)`, `NOT_AVAILABLE`) as `DealCard.svelte` 9, 42-49. Not `longDate` (US order); write a month-name formatter for "12 Dec 2026".

### Copy rules (D-21)
No advice or verdict wording, no "appraisal", "market value", "you should". Keep all strings in `copy.ts` and add a copy test that asserts no banned strings and runs `checkAdviceLanguage` (`packages/core/src/finance/memo-language.ts`) over each constant.

### Sample data and guard-real-data
Place under a `fixtures/` folder, no emails or phones, ZIP3 only 742/702/858, dates relative to injected `today` (model: `agent/fixtures/sample-contacts.ts`, metros in `data/fixtures/sample-metros.ts`). Never written to Dexie.

### Integer safety
`MAX_CENTS` bound on every cents field in the schema (deals schema does not do this); cap 50 units, rent <= 100_000_000 cents.

## No Analog Found / Partial

| File | Reason |
|---|---|
| `portfolio.ts` `leaseEnds()` day-number math | No `daysBetween` in core; build from `Date.UTC` per RESEARCH Q8 (`core/crm/dates.ts` only has `isIsoDate`, `addDays`). |
| `TotalsStrip.svelte`, `LeaseEnds.svelte` | No existing totals strip; reuse DealCard `<dl>` classes and token classes (`ui:guard`). |
| "Remove then inline Undo" in investor deals | Saved deals have no Undo (ConfirmDialog says "can't be undone"); combine `ConfirmDialog` (DealCard) with `SensitivityUndo` (D-28). |

## Metadata

**Analog search scope:** `features/investor/{deals,analyzer,overview}`, `features/agent/crm`, `storage/`, `packages/core/src/finance`, `tests/e2e/support`, investor routes.
**Files read in full or in part:** 16. Not read (planner to open): `form-model.test.ts`, `quick-add.ts`, `db.test.ts`, `repo.test.ts`, `backup.test.ts`, `routes.spec.ts`, `sweep.spec.ts`, README, privacy page; line numbers for these come from 25-RESEARCH.md Q3/Q6/Q7 and should be re-verified when editing.
**Pattern extraction date:** 2026-12-16
