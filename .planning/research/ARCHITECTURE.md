# Architecture Patterns: v1.4 Debt Closure and Depth

**Domain:** Additive features and debt closure on a live static SvelteKit 3 + Dexie + RentCast-gateway app (Tran Real Estate Tools)
**Researched:** 2026-12-19
**Overall confidence:** HIGH for integration points (read from code on disk at HEAD `0440139c`), MEDIUM for HUD Small Area FMR (web search only; the FY2027 SAFMR file was not found and huduser.gov blocks scripted downloads), MEDIUM for size figures (measured on the committed `fmr.json`, nothing built).
**Scope rule:** read-only on source. Nothing was built, run or committed. Anything not confirmed in code is labelled ASSUMPTION.

## Headline findings

| # | Finding | Evidence (real paths) | Consequence |
|---|---------|-----------------------|-------------|
| H1 | **"Calendar reminders on exported viewings" has no existing export to extend on the renter side.** The only `.ics` code is the agent follow-up export; the renter shortlist has a `toured` status but no viewing date. | `packages/core/src/agent/ics.ts` (all-day `VEVENT`, no `VALARM`, no timed events), `packages/core/src/renter/records.ts` (`shortlistItemSchema` has `status`, `statusHistory`, `notes`, nothing dated), `apps/web/src/lib/features/agent/tasks/calendar-export.ts` | This is two things, not one: a new optional viewing date on shortlist items plus a renter export, and a `VALARM` capability in the shared serializer. **Confirm the intended meaning with the owner before the phase is planned** (ASSUMPTION: renter adds a viewing date/time to a shortlisted listing and exports it with a reminder). |
| H2 | **`fmr.json` cannot be shrunk much by encoding; shard it.** Measured on the committed file: 803,812 B raw / 152,312 B gzip. Minified JSON 597 KB / 147 KB. Delta + run-length encoding 403 KB / 91.5 KB. Sharding by 3-digit ZIP prefix gives 896 files, the largest 826 B gzipped. The entropy is in the ZIP-to-area map (18,601 runs), not whitespace. | Measured by reading `apps/web/static/data/hud-fmr/fmr.json` (2,423 areas, 24,963 matched ZIPs, 8,796 spanning ZIPs) | A lookup fetches about 1 KB instead of 154 KB. Total bytes on disk do not fall (670 KB raw), so "smaller" must be defined as bytes fetched per lookup. Sharding is also the shape that makes history cheap (one shard per fiscal year per ZIP3). |
| H3 | **The sensitivity grid needs no new math primitives.** `applySensitivity(inputs, levers)`, `leverBounds`, `leverValueAt`, `leverBaselines` and the pure `analyze` already exist; a grid is N x M calls of `analyze`. The page state deliberately never lets slider state reach the saved deal (D-17). | `packages/core/src/finance/sensitivity.ts`, `apps/web/src/lib/features/investor/analyzer/sensitivity-state.svelte.ts` | One new pure function in core plus one presentational component. The grid must read the page's *parsed saved inputs*, not `SensitivityState.overrides`. |
| H4 | **The portfolio printout is a copy of the memo/snapshot print pattern, with no new storage.** `(print)/print/memo/` and `(print)/print/snapshot/` read `?id=` in `onMount` from Dexie and render inside the shared `PrintReport` shell; `buildPortfolioView()` is already a pure view-model. | `apps/web/src/routes/(print)/print/memo/+page.svelte`, `lib/features/shared/print/PrintReport.svelte`, `lib/features/investor/portfolio/portfolio-view.ts`, `portfolioRepo.ts` | New route `/print/portfolio/` is a registry change (see H9), not a data change. No Dexie version bump. |
| H5 | **The Market Snapshot record is frozen and key-whitelisted; adding FMR means adding one optional record key and touching the privacy guard.** `SNAPSHOT_RECORD_KEYS` is the 14-key whitelist; `snapshotViolations()` refuses an unknown top-level key on write and on backup import. The print route reads only the saved record (never the response cache). | `apps/web/src/lib/storage/studio/tables.ts` (lines 47, 137), `snapshots-repo.ts` (`addSnapshot`), `features/studio/snapshot/build-record.ts`, `routes/(print)/print/snapshot/+page.svelte` | Add `fmr` (nullable, optional on read) to the whitelist, build it at save time from already-loaded data, and treat it as absent on old rows. Keep it OUT of the AI prompt facts (`factsForPrompt`, `snapshotAllowedNumbers`) so the prompt version and the numeric post-check do not change. No Dexie bump (additive, non-indexed). |
| H6 | **Usage counts need an `event(name)` on the existing tracker, not a new transport.** `createTracker()` only has `pageview()`; `buildPageview` already emits Umami's `type: 'event'` body with `data.portal`. The tracker is a lazy chunk (`boot.ts`) imported only from the root layout's compile-time gate, and its ~0.86 KB gz is the named allowance outside the oracle. | `apps/web/src/lib/analytics/{beacon,payload,boot,consent}.ts`, `apps/web/src/routes/+layout.svelte`, `scripts/serve-pages.mjs` (Umami-shaped collector for tests) | Add a closed event-name union and `Tracker.event()`; call it through a tiny `track()` helper that dynamic-imports `boot.ts`. Counts then come from the owner's Umami dashboard; there is nothing to render in-app. Trust/privacy copy and `trust-claims.test.ts` must change in the same plan, because the privacy page says the site "doesn't count visits" on no-analytics builds and the trust row says "Each page view". |
| H7 | **The budget oracle debt gates every other change, so it goes first.** WR-01 (fails open on unrecognised Kit boot), WR-02 (1,024 B tolerance although the measured diff is 0 B), WR-03 (headroom asserted on a figure that excludes the tracker; configured `tools/affordability/` is about 113 B over the 58 KB line on real transfer), WR-04 (`GATED` is a literal of nine routes, not derived), WR-05 (the `shell` rolldown group depends on undocumented chunk ordering). | `scripts/assert-budget.mjs`, `scripts/lib/transfer-compare.mjs`, `apps/web/tests/e2e/helpers/js-transfer.ts`, `apps/web/vite.config.ts` lines 57-61 | Usage counts add code to the tracker chunk (WR-03 territory). Fix the headroom arithmetic before adding to the tracker, and before any feature touches a gated route. |
| H8 | **Only 12 routes are budget-gated and none of the new features live on one.** `HARD` = `tools/`, `tools/<slug>/`, `for-*/`, `feedback/`, `trust/`, `extension/`. The investor, renter, agent, print and settings routes are not gated. | `scripts/assert-budget.mjs` `HARD`/`REPORT` | Grid, portfolio print, renter viewings, snapshot FMR add no gated bytes. The one exception is any `track()` call site placed on a calculator page: keep event call sites in portal routes only. Trust page copy changes (H6) land on a gated route (`trust/`), so measure it. |
| H9 | **A new route is a seven-registry change** and an unlisted route fails the build (`handleUnseenRoutes: 'fail'`). | `apps/web/tests/e2e/routes.ts` (`PRINT_ROUTES`, drift spec), `apps/web/kit.options.js` `prerender.entries`, `scripts/assert-csp.mjs` `EXPECTED_PAGES`, `scripts/assert-seo.mjs` (print is `Disallow`ed, not in sitemap), `scripts/launch-audit.mjs` `PERF_ROUTES`, `README.md` Routes table | `/print/portfolio/` is the only new route in v1.4. Do it in one plan that edits all registries, and make `readme.test.ts` compare the Routes table to `routes.ts` so the README debt cannot recur. |
| H10 | **Phase 26 review items split cleanly: IN-02 and IN-06 are core/copy changes that must land before FMR restructuring; WR-01 to WR-03 of that review are the generator's rules and must be fixed when the file layout changes.** | `.planning/milestones/v1.3-phases/26-hud-fair-market-rent/26-REVIEW.md`; `packages/core/src/markets/fmr.ts`, `scripts/lib/hud-fmr-rules.mjs` (`checkFmrFile` accepts a wrong `schema`/`version` and an empty file), `scripts/lib/xlsx-mini.mjs` (no row/cell cap) | If IN items are fixed after sharding, each fix is made twice. The `--check` gate (WR-01) must be rewritten for a directory layout anyway. |
| H11 | **Keyless demo for calendar export (W2) is one flag in `eligibleItems()`, not new storage.** Sample tasks are excluded on purpose (`task.sample`), and `loadSampleContacts()` already builds 12 dated sample contacts/tasks in memory via `buildSampleData`. | `features/agent/tasks/calendar-export.ts`, `features/agent/samples/samples.ts`, `features/agent/fixtures/sample-contacts.ts` | Add an explicit `sampleDemo` path that builds the export from `buildSampleData(today, now)` in memory (never written to Dexie, never counted as the owner's tasks), file name and preview marked "sample". Keeps the "sample tasks aren't included" guarantee for real exports. |
| H12 | **HUD Small Area FMR is a different data shape (ZIP to five rents directly), is mandatory only in HUD-designated metros, and HUD files cannot be fetched by script.** | Web search: HUD SAFMR page and data.gov catalog entries (FY2026 and older files seen; FY2027 file not found); existing generator already assumes a manual browser download (`docs/HUD-FMR-REFRESH.md`) | Same owner-download model as FMR. SAFMR data goes in the shard as a per-ZIP override of the area rent; the lookup precedence rule is "SAFMR for that ZIP if present, else area FMR, else spanning/unknown". MEDIUM confidence: confirm the FY2027 file name, columns and designated-area list before planning. |

## Recommended Architecture

No new runtime layer. Everything stays inside the existing seams: pure math in `packages/core`, view-models and Dexie repos in `apps/web/src/lib/features/<portal>/...`, static same-origin data under `apps/web/static/data/`, and generation or gating logic in `scripts/`.

```
packages/core/src
  finance/sensitivity-grid.ts        NEW  pure grid over analyze() + applySensitivity()
  calendar/ics-core.ts               NEW  oneLine/escapeText/foldLine/VALARM/timed VEVENT (moved out of agent/ics.ts)
  agent/ics.ts                       MOD  keeps the all-day follow-up builder, imports ics-core, adds optional alarm
  renter/ics.ts (or calendar/viewing-ics.ts)   NEW  viewing events with VALARM
  renter/records.ts                  MOD  shortlistItemSchema gains optional `viewing`
  markets/fmr.ts                     MOD  lookupFmrAll(), safmr precedence, history lookup, IN-02 fix
  markets/types.ts                   MOD  FmrData split into FmrIndex + FmrShard types
apps/web/src/lib
  features/investor/analyzer/SensitivityGrid.svelte     NEW
  features/investor/analyzer/AnalyzerPage.svelte        MOD  mounts the grid beside SensitivityPanel
  features/investor/portfolio/PortfolioPrintout.svelte  NEW
  features/investor/portfolio/PortfolioPage.svelte      MOD  "Print summary" link
  routes/(print)/print/portfolio/+page.svelte           NEW
  features/renter/shortlist/ViewingEditor.svelte        NEW  date/time field on ShortlistCard
  features/renter/shortlist/viewing-export.ts           NEW  mirrors agent calendar-export.ts
  features/renter/shortlist/ViewingExport.svelte        NEW  preview dialog (copy of CalendarExport.svelte pattern)
  features/agent/tasks/calendar-export.ts + CalendarExport.svelte   MOD  sampleDemo path, optional reminder
  data/hud/load.ts                   MOD  per-ZIP3 shard loader + index loader (memoised per key)
  data/hud/sample.ts                 MOD  unchanged API, sample fixture feeds the same shard shape
  features/shared/fmr/FmrBenchmark.svelte, FmrView.svelte   MOD  SAFMR line, history disclosure, IN-01/05/07
  features/shared/fmr/copy.ts        MOD  IN-06 percentile wording, SAFMR/history strings
  features/studio/snapshot/{build-record,SnapshotBuilder,SnapshotReport,report-copy}.ts(x)   MOD  benchmark block
  storage/studio/{tables,types}.ts   MOD  `fmr` key in SNAPSHOT_RECORD_KEYS and SnapshotRecord
  routes/(print)/print/snapshot/+page.svelte            MOD  renders saved fmr block
  analytics/{payload,beacon,boot}.ts MOD  event(name) with a closed allowlist
  analytics/track.ts                 NEW  fire-and-forget helper, dynamic import of boot.ts
scripts/
  gen-hud-fmr.mjs, lib/hud-fmr-rules.mjs, lib/xlsx-mini.mjs   MOD  shard writer, SAFMR + history inputs, rewritten --check, WR-01..03/IN-03/04
  assert-budget.mjs, lib/transfer-compare.mjs, apps/web/tests/e2e/helpers/js-transfer.ts   MOD  WR-01..WR-05
  readme.test.ts                     MOD  Routes table pinned to routes.ts
  launch-audit.mjs                   RUN  regenerated at the end (no code change expected)
apps/web/static/data/hud-fmr/        MOD  index.json + <fy>/<zip3>.json shards (replaces fmr.json)
```

### Component Boundaries

| Component | Responsibility | Communicates With |
|-----------|---------------|-------------------|
| `finance/sensitivity-grid.ts` (core) | Pure: from saved `DealInputs` and two lever index ranges, return a matrix of `DealAnalysis` metric values and nulls with reasons | `analyze`, `applySensitivity`, `leverBounds`, `leverValueAt`; consumed by `SensitivityGrid.svelte` |
| `SensitivityGrid.svelte` | Render the matrix as an accessible table (color plus icon plus text, stacked at phone width), metric picker, highlight of the baseline cell | Reads `AnalyzerPageState.parsed.inputs` (saved), never `SensitivityState.overrides`; no writes to the deal |
| `PortfolioPrintout.svelte` + `/print/portfolio/` | Chrome-free printout of totals, per-property figures, lease ends | `portfolioRepo.ts` (read), `buildPortfolioView`, `PrintReport`, memo `PRINT_DISCLAIMER` text |
| `calendar/ics-core.ts` (core) | Shared RFC 5545 subset: escaping, folding, `DTSTAMP`, `UID`, all-day and floating-time `VEVENT`, `VALARM` | `agent/ics.ts`, renter viewing builder |
| `viewing-export.ts` | Decide eligible shortlist items (live, non-sample, has `viewing`), build preview events and file text from one input | `listShortlist()` repo, core viewing builder, `downloadText` |
| HUD loader (`data/hud/load.ts`) | `loadFmrIndex()` once, `loadFmrShard(fy, zip3)` memoised per key; validates with zod; failure reads as unknown | `asset()` same-origin GET only, no gateway, no Dexie |
| `markets/fmr.ts` (core) | Pure lookup: SAFMR override, area FMR, spanning, unknown; all five bedroom columns; history series | Loader output types only |
| Snapshot `fmr` block | Frozen at save time from the shard already in hand | `build-record.ts`, `SnapshotReport.svelte`, print route |
| `analytics/track.ts` | `track(name)` no-op when the build has no host; otherwise lazy `boot.event(name)` | `boot.ts`, `consent.ts` (GPC/DNT gate stays in the tracker) |

### Data Flow

**Sensitivity grid:** analyzer form state (`parsed.inputs`) -> `sensitivityGrid(inputs, {rent: idx[], rate: idx[]})` -> matrix -> table. Pure and synchronous; 0 RentCast calls; nothing persisted.

**Portfolio print:** `/print/portfolio/` (prerendered shell) -> `onMount` reads Dexie `portfolio` table (or sample properties when `?id=sample`) -> `buildPortfolioView(properties, today)` -> `PrintReport`. User prints to PDF from the toolbar button.

**Renter viewing export:** shortlist card sets `viewing { date, time|null, reminderMinutes }` on the item (Dexie `renterShortlist`, non-indexed field, no version bump) -> button loads rows -> `buildViewingExport()` returns `{filename, text, events}` -> preview dialog -> `downloadText`. Same input feeds preview and file so they cannot drift (the existing rule in `calendar-export.ts`).

**FMR, new shape:** page needs FMR for (zip, bedrooms) -> loader fetches `data/hud-fmr/index.json` once (fiscal years available, notice, effective date, SAFMR ZIP3 list) -> fetches `data/hud-fmr/<fy>/<zip3>.json` (about 1 KB) -> core `lookupFmr` returns SAFMR figure, area figure, spans or unknown. History = the same call for each older fiscal year listed in the index, run only when the user opens the history disclosure.

**Snapshot benchmark:** builder has a ZIP -> (same shard path, no bedroom needed) `lookupFmrAll(zip)` -> five rents plus area name plus fiscal year -> `buildSnapshotRecord({fmr})` freezes it -> print route renders from the record. The AI notes prompt is unchanged.

**Usage counts:** user action -> `track('portfolio_printed')` -> (build has host and id) `import('#lib/analytics/boot.ts')` -> `tracker.event(name)` -> GPC/DNT gate -> `send()` to the Umami host already in `connect-src`. No new host, no new CSP entry.

## Per-feature integration map

| Feature | New | Modified | Dexie / backup | Registries and gates touched |
|---------|-----|----------|----------------|------------------------------|
| Rate-by-rent grid | `core/finance/sensitivity-grid.ts` (+ test, property tests against `analyze`), `SensitivityGrid.svelte`, `sensitivity-grid-format.ts` | `AnalyzerPage.svelte`, `core/finance/index.ts` | none | `scripts/trust-claims.test.ts` unaffected; a11y spec (`apps/web/tests/e2e/investor/`) gets the grid; mutation test that grid baseline cell equals `analyze(saved)` |
| Portfolio printout | `routes/(print)/print/portfolio/+page.svelte`, `PortfolioPrintout.svelte` | `PortfolioPage.svelte`, `portfolio/copy.ts` | none | `routes.ts` `PRINT_ROUTES`, `kit.options.js` entries, `assert-csp` EXPECTED_PAGES, `launch-audit` PERF_ROUTES, README Routes, print E2E (model on `snapshot-print.spec.ts`) |
| Renter viewing reminders | `core/calendar/ics-core.ts`, `core/renter/viewing-ics.ts`, `ViewingEditor.svelte`, `viewing-export.ts`, `ViewingExport.svelte` | `core/agent/ics.ts` (delegates), `core/renter/records.ts` (optional `viewing`), `ShortlistCard.svelte`, `package.json` exports of `@tran/core/...` | none (optional non-indexed field); `shortlistItemSchema` must still accept old backups | existing 18-table backup roundtrip spec (`backup-roundtrip.spec.ts`) must seed a row with `viewing`; `ics.test.ts` pins stay green after the move (do not change agent output bytes) |
| Keyless calendar demo (W2) | in-memory sample build in `calendar-export.ts` | `CalendarExport.svelte`, `AgentHome`/Today queue entry point | none (never written) | `agent-calendar.spec.ts`, keyless studio spec |
| FMR shards + SAFMR + history | shard writer and index writer in generator, `core/markets` shard types, SAFMR workbook parser, history UI | `gen-hud-fmr.mjs`, `hud-fmr-rules.mjs`, `xlsx-mini.mjs`, `load.ts`, `fmr.ts`, `FmrBenchmark.svelte`, `FmrView.svelte`, `copy.ts`, `precache-filter.ts` (path unchanged: `hud-fmr/`), `docs/HUD-FMR-REFRESH.md`, `HUD_FILE_ROW` in `trust/claims.ts`, data-coverage page | none | `pnpm fixtures:check` (calls `--check`), `hud-fmr-docs.test.ts`, `gen-hud-fmr.test.ts`, `service-worker-guard.test.ts`, trust-claims row text, `hud-fmr.spec.ts`; the live smoke request ceiling (1,600) is unaffected because lookups happen only on user input |
| Snapshot FMR benchmark | `fmr` record shape, report block | `build-record.ts`, `tables.ts` (whitelist and `snapshotViolations`), `types.ts`, `SnapshotBuilder.svelte`, `SnapshotReport.svelte`, `SnapshotSectionToggles.svelte` (section key or fold into key figures), print route, `snapshot-calls.test.ts` (assert 0 RentCast calls added) | additive optional key; old rows read as `fmr: null`; backup import re-runs the guard, so a new-app backup imported into an older app would be refused (acceptable, forward-only) | `scripts/banned-terms` (copy must not read as appraisal or CMA; the report is already labelled "not a CMA"), `snapshot-print.spec.ts` |
| Usage counts (GTM-04) | `analytics/track.ts`, event union and tests | `payload.ts`, `beacon.ts`, `boot.ts`, call sites in portal components, `trust/claims.ts` `ANALYTICS_ROW`, privacy page analytics paragraph, `analytics.configured.spec.ts`, `scripts/serve-pages.mjs` (record `name`) | none | `assert-csp` unchanged (host already allowed), budget oracle WR-03 fix must precede, `trust-claims.test.ts` |
| Budget oracle hardening | build-level check that Kit's `payload` chunk is its own chunk (WR-05), fail-closed boot parser tests (WR-01) | `assert-budget.mjs`, `transfer-compare.mjs`, `js-transfer.ts`, `vite.config.ts` group regex anchoring, `docs/RUNBOOK.md` | none | `assert-budget.test.ts`, `transfer-compare.test.ts`, both CI budget steps (deploy build and analytics-on build) |
| Extension release proof (EXT-10) | none in code | possibly `apps/extension/package.json` version + `CHANGELOG.md` entry so `version` and `notes` checks pass on the new tag | none | `.github/workflows/extension-release.yml` `ci-status` step runs for the first time on a real tag; needs owner-approved push of both main and the tag |
| README Routes table | test that derives expected rows from `routes.ts` | `README.md`, `scripts/readme.test.ts` | none | `readme.test.ts` |
| Regenerate `docs/LAUNCH-AUDIT.md` | none | generated file only | none | must run after the final deploy so it audits the live commit (project convention) |
| Phase 26 IN-01..IN-07 | none | `FmrView.svelte` (IN-01 heading prop, IN-05 icon and disclaimer placement, IN-07 chip class), `fmr.ts` (IN-02), `gen-hud-fmr.mjs` (IN-03), `hud-fmr-rules.mjs` (IN-04), `copy.ts` (IN-06) | none | FMR unit and browser tests |

## Patterns to Follow

### Pattern 1: One shared input feeds preview and file
**What:** `buildCalendarExport()` returns `{filename, text, count, events}` from one `items` array, with the clock injected (`today`, `exportedAt`).
**When:** the renter viewing export and the sample demo. Copy it exactly; never build the preview and the file from different calls.

### Pattern 2: Freeze derived data at save time
**What:** `buildSnapshotRecord` builds a deep-frozen record from data already loaded; the print route reads only the record.
**When:** the snapshot FMR block. The shard is read at save time, the record keeps `fiscalYear`, `areaName` and five rents; the print page never refetches.

### Pattern 3: Same-origin static data with a memoised loader
**What:** `loadHudFmr` is one `asset()` GET, memoised, failure clears the memo so a later call retries, and a bad file reads as "unknown", never as a figure.
**When:** shard loader. Memo per key (`fy/zip3`) and keep the failure path.

```typescript
const memo = new Map<string, Promise<FmrShard>>();
export function loadFmrShard(fy: number, zip3: string, fetchFn: typeof fetch = (...a) => fetch(...a)) {
  const key = `${fy}/${zip3}`;
  let p = memo.get(key);
  if (!p) {
    p = fetchFn(asset(`data/hud-fmr/${fy}/${zip3}.json`))
      .then((r) => { if (!r.ok) throw new Error(`HUD FMR shard: HTTP ${r.status}`); return r.json(); })
      .then(parseFmrShard)
      .catch((e) => { memo.delete(key); throw e; });
    memo.set(key, p);
  }
  return p;
}
```

### Pattern 4: Closed-union analytics events
**What:** event names are a compile-time union; the payload carries the name and portal only, never a value, id, ZIP or amount. `track()` is a no-op without a host.
**When:** usage counts. Prefer about eight to ten names that map to roadmap success criteria (analyzer saved, grid viewed, portfolio printed, viewing exported, calendar exported, snapshot saved, FMR shown, memo printed).

```typescript
export type UsageEvent = 'grid_viewed' | 'portfolio_printed' | 'viewing_exported' | 'calendar_exported' | 'snapshot_saved' | 'fmr_shown';
export function track(name: UsageEvent): void {
  if (!(__ANALYTICS_HOST__ && __ANALYTICS_WEBSITE_ID__)) return; // dropped by the bundler in no-analytics builds
  import('#lib/analytics/boot.ts').then((m) => m.event(name)).catch(() => {});
}
```

### Pattern 5: Refactor-under-pins for the ICS move
**What:** move the escaping, folding and serializer helpers into `calendar/ics-core.ts` and make `agent/ics.ts` delegate, with `ics.test.ts` and the agent E2E untouched and green. Only then add `VALARM` and timed events behind new optional parameters.
**When:** before any renter viewing code. Agent file output must stay byte-identical.

## Anti-Patterns to Avoid

### Anti-Pattern 1: Reading slider state into the grid
**What:** building the grid from `SensitivityState.overrides`.
**Why bad:** violates D-17 (nothing in the form, `draft()`, `dealSnapshot` or autosave can see a lever) and would make the grid change while the user drags.
**Instead:** grid from saved parsed inputs; mark the baseline cell; a cell click may preload a lever through the existing `SensitivityState` API only if the plan asks for it.

### Anti-Pattern 2: Putting the FMR figure into the AI notes prompt
**What:** adding the benchmark to `factsForPrompt` or `snapshotAllowedNumbers`.
**Why bad:** bumps the prompt version, widens the numeric post-check, and gives the model a government-sourced number to narrate (verdict-free copy is a Phase 26 rule).
**Instead:** deterministic report block only.

### Anti-Pattern 3: Per-year mega files for history
**What:** one `fmr-<fy>.json` per year at 800 KB each.
**Why bad:** five years of history is 4 MB raw and every history view downloads 154 KB gzipped per year.
**Instead:** shards, history fetched lazily when the disclosure opens.

### Anti-Pattern 4: Counting values, not actions
**What:** event data such as ZIP, price, bedroom count or listing id.
**Why bad:** the trust page promises "Never your keys or anything you type"; a value breaks the claim and `trust-claims.test.ts`.
**Instead:** name plus portal only.

### Anti-Pattern 5: Tracker call sites on gated routes
**What:** `track()` imports in `tools/*` pages.
**Why bad:** tool pages sit at about 57-58 KB; every static import counts.
**Instead:** portal routes only; if a tool-page event is wanted, drive it from the layout `afterNavigate` path-based pageview, which already exists.

## Suggested Build Order

Numbering continues at Phase 27. Rationale is dependency-first: gates and shared code before consumers; owner-gated and "last-commit" items at the end.

1. **Phase 27: Gates and Records Foundation** (debt, no product behaviour)
   - Budget oracle WR-01..WR-05 (`assert-budget.mjs`, `transfer-compare.mjs`, `js-transfer.ts`, `vite.config.ts`).
   - Phase 26 IN-01, IN-02, IN-05, IN-06, IN-07 in the existing FMR files (IN-03/IN-04/WR-01..03 move to Phase 29 because they sit in the generator being rewritten).
   - README Routes table completed AND pinned to `routes.ts` in `readme.test.ts`.
   - Phase 18/20/21 record items (frontmatter, `nyquist_compliant`, review info items).
   - Why first: every later feature is measured by the oracle; the usage-count phase needs the corrected headroom; IN-02 and IN-06 would otherwise be fixed twice.
2. **Phase 28: Investor Depth** (grid, portfolio printout). No cross-dependencies; pure core plus one new print route. Adds the only new route, so the README table and registries are exercised once by the pin from Phase 27.
3. **Phase 29: FMR Data v2** (shards, SAFMR, history data, generator, rewritten `--check`, fixed WR-01..03/IN-03/IN-04 of the Phase 26 review, refresh doc). Highest risk and the only phase with owner-supplied inputs (HUD workbooks). Ship the loader and core lookup with the old UI still working (same `lookupFmr` result for area figures) so consumers can be built on the new shape.
4. **Phase 30: FMR Consumers** (SAFMR line, history disclosure, Market Snapshot benchmark). Depends on 29. Snapshot record change and privacy-guard edit live here.
5. **Phase 31: Calendar Depth** (ICS core extraction, renter viewing date and export with reminder, agent keyless demo W2, preparing the deferred UAT rows 23-1/2/6 as a written script). Independent of 28 to 30; grouped because it shares `ics-core`.
6. **Phase 32: Usage Counts (GTM-04)**. Last feature phase so the event names cover everything built above and the trust/privacy copy is edited once. Needs Phase 27 (WR-03) and an owner-provided Umami host and website id for the live proof (CI vars `PUBLIC_ANALYTICS_HOST`, `PUBLIC_ANALYTICS_WEBSITE_ID`, root build only).
7. **Phase 33: Release Proof and Closing Records**. `ext-v*` tag on a green `main` commit (EXT-10), final deploy, then regenerate `docs/LAUNCH-AUDIT.md` at the deployed commit, record deferred UAT rows as still deferred, complete-milestone.

Notes on ordering choices:
- The grid and printout (28) could run in parallel with 29 because they share no files; keep them separate phases so the 29 owner-input wait does not block them.
- The extension tag is not the same as a main push: `ci-status` requires a push-triggered green `ci` run on `main` for the tagged commit, so push main, wait for green, then tag. The `version` check needs the tag to equal `apps/extension/package.json` version and a matching CHANGELOG entry, so a throwaway proof tag needs a version bump (ASSUMPTION: 0.1.1) or an owner choice to cut a real release.
- Every push needs owner approval and a fresh `pnpm audit:deps`; the roadmap should not assume an automatic push at each phase end.

## Scalability Considerations (size and cost)

| Concern | Today | After v1.4 | Mitigation |
|---------|-------|------------|------------|
| Bytes fetched per FMR lookup | 154 KB gz (one file) | about 1 KB gz per shard, +1 KB per history year on demand | ZIP3 shards (H2) |
| Files in the Pages artifact | one data file | about 900 per fiscal year (index + shards) | Fine for Pages (7-day artifact retention is already set); keep `precache-filter.ts` excluding `hud-fmr/` so install time does not grow |
| Repo size | 804 KB data | about 700 KB per fiscal year committed; five history years about 3.5 MB | Commit history years once, gate with `--check`; consider not backfilling beyond three years (ASSUMPTION, owner decision) |
| Grid compute | n/a | 49 to 81 `analyze` calls per render | Cheap and synchronous; memoise per saved-inputs hash (`finance/analysis-hash.ts` exists) |
| Initial JS on gated routes | 57.3 to 59.7 KB (tightest `tools/affordability/` configured) | unchanged by design | WR-03 fix; no static imports from gated routes |
| Tracker chunk | about 0.86 KB gz | grows by a few hundred bytes (`event()` + allowlist) | Keep the allowlist in `track.ts` types only; count the chunk in the headroom rule |

## Risks and research flags for phases

- **Phase 29 (needs deeper research):** the FY2027 SAFMR file name, columns, ZIP list and designated metros were not confirmed; HUD historical FMR file availability and per-year workbook header drift (the generator pins `WORKBOOK_HEADER`) are unknown; the Census crosswalk is fixed at 2020 so history years use the same ZIP-to-area map (HUD area boundaries change over time, so a history figure for a ZIP may be for a different area than today: copy must say "the area this ZIP maps to today").
- **Phase 31 (needs product confirmation, then standard patterns):** H1 meaning; `VALARM` support differs by calendar app and Google Calendar import is known to ignore alarms (MEDIUM, from general knowledge, not verified here) so the reminder wording must not promise a notification; this is exactly deferred UAT row 23-1 and cannot be proven on this machine.
- **Phase 30:** the snapshot report is labelled "not a CMA or appraisal"; an FMR line beside market figures must not read as a valuation. Run `pnpm banned` and the counsel-sensitive copy through the existing UI-SPEC review.
- **Phase 32:** the live proof needs the owner's Umami instance; keep it as an owner-gated row like GTM-01..03 were. The privacy page has two branches of text (analytics on or off); both are pinned by tests.
- **Phase 33:** the extension tag creates a real draft release; the workflow runs the file from the tagged commit (20-REVIEW IN-03), so the tag must point at a commit whose workflow file is the intended one.
- **Standard patterns, unlikely to need research:** Phase 27, 28, and the viewing-export copy of the agent export.

## Sources

- Code read at HEAD `0440139c`: `apps/web/src/lib/analytics/*`, `apps/web/src/routes/+layout.svelte`, `packages/core/src/agent/ics.ts`, `packages/core/src/finance/{sensitivity,portfolio}.ts`, `packages/core/src/markets/fmr.ts`, `apps/web/src/lib/data/hud/load.ts`, `scripts/gen-hud-fmr.mjs`, `scripts/lib/hud-fmr-rules.mjs`, `scripts/assert-budget.mjs`, `apps/web/vite.config.ts`, `apps/web/src/lib/storage/studio/tables.ts`, `apps/web/src/lib/features/studio/snapshot/*`, `.github/workflows/extension-release.yml` (HIGH)
- `.planning/milestones/v1.2-MILESTONE-AUDIT.md`, `v1.3-MILESTONE-AUDIT.md`, `v1.2-phases/19-*/19-REVIEW.md` (WR-01..WR-05), `v1.3-phases/26-*/26-REVIEW.md` (IN-01..IN-07) (HIGH)
- Measured size figures: node run over `apps/web/static/data/hud-fmr/fmr.json` (HIGH for the numbers, MEDIUM for how they generalise to other fiscal years)
- HUD Small Area FMR: search results from [catalog.data.gov SAFMR Zip Code Tab Areas](https://catalog.data.gov/dataset/safmr-zip-code-tab-areas) and [HUD User FMR datasets](https://www.huduser.gov/PORTAL/datasets/fmr.html) (LOW to MEDIUM; FY2027 SAFMR file not located)
