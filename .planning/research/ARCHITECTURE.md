# Architecture Patterns: v1.3 Portal Features

**Domain:** Eight additive features on a live static SvelteKit 3 + Dexie + RentCast-gateway app (Tran Real Estate Tools)
**Researched:** 2026-12-09
**Overall confidence:** HIGH for integration points (read from the code on disk), MEDIUM for JS-budget sizing (estimated from source sizes, nothing was built or measured), MEDIUM for the HUD findings (live probes of the API; the data files themselves could not be fetched, a WAF challenge blocks scripted downloads).
**Scope rule:** only what the eight new features need. Nothing was built, run or committed. Anything not confirmed in code is labelled ASSUMPTION.

## Headline findings

| # | Finding | Evidence (real paths) | Consequence |
|---|---------|-----------------------|-------------|
| H1 | **Price-dropped badges compute from data already in every `Listing` row at 0 calls.** `Listing.history: PriceEvent[]` is mapped from RentCast's date-keyed history, and `toRawHistory` plus `historyEvents` already turn it into `rent-changed`, `delisted`, `relisted` events with signed `change`. | `packages/core/src/listings/types.ts`, `apps/web/src/lib/features/renter/listing/history.ts`, `packages/core/src/renter/history.ts`; the 60 sample rentals already carry 16 multi-event histories and 3 removed rows (`apps/web/src/lib/data/fixtures/rentals.json`) | New pure function in core, no gateway, no Dexie, no fixture change needed. |
| H2 | **"Likely rented" cannot appear in live search results.** The renter search sends `status: 'Active'` only. Removed listings reach the UI through shortlist snapshots, the by-id detail, cached rows and the saved-search `gone` diff. | `packages/core/src/listings/request.ts` line 68; `listing/resolve.ts`; `packages/core/src/alerts/diff.ts`; `ShortlistCard.svelte` (`newer` cache row) | Wire "likely rented" into ShortlistCard, listing detail and the saved-search "gone" count, not into ResultsList. Copy must be hedged (RentCast removal is not proof of a rental). |
| H3 | **Sliders need no new math.** `analyze(inputs: DealInputs)` is pure; every lever (rent, rate, vacancy) is already an input field (`rentCents`, `financing.annualRatePct`, the `kind: 'vacancy'` expense line). | `packages/core/src/finance/analyze.ts`, `types.ts` | Add one pure `applySensitivity(inputs, deltas) -> DealInputs` and call the unchanged `analyze` twice (baseline, adjusted). No `ANALYZER_VERSION` bump. |
| H4 | **The portfolio needs exactly one Dexie version bump (v8)** and a backup registration. Every other feature is schema-free. | `apps/web/src/lib/storage/db.ts` (versions 1-7, append-only), `backup-registry.ts` (`DEFAULT_TABLES`), `features/investor/deals/tables.ts` (the pattern) | Pins that must change in the same plan: `db.test.ts` (`verno` 7, three places), `backup-registry.test.ts` `DEFAULTS`, `data/schema-registry.test.ts`. |
| H5 | **Follow-up tasks are already date-only local strings** (`Task.dueDate` = `YYYY-MM-DD`, `status`, `sample`, tombstones via `deletedAt`). That maps cleanly to all-day `VEVENT`s. There is no ICS code anywhere (grep for `VCALENDAR` found nothing). | `packages/core/src/agent/types.ts`, `storage/agent/tasks-repo.ts` (`listOpenTasks`), `features/agent/import/csv-export.ts` (`downloadText`) | Hand-write a tiny dependency-free serializer in core, mirroring `@tran/core/csv` (the repo's stated rule: every dependency is supply-chain surface on a key-holding origin). |
| H6 | **A marketing route cannot import `lib/ai/**`, storage, data or portal features** (ESLint `MARKETING_FORBIDDEN = ['storage','ai','data', ...PORTAL_FOLDERS]`). The existing Fair Housing UI (`FairHousingText`, `FindingsSummary`, `segmentText`) lives in `lib/ai/ui` and drags `@tran/core/ai` and bits-ui popover. | `eslint.config.js` lines 83-97, 243-258; `lib/ai/ui/panel-controller.ts` | The public checker is a new marketing-safe component under `lib/components/tools/` that imports only `@tran/core/fair-housing`; `segmentText` moves to core (one implementation, `lib/ai/ui` re-imports it). |
| H7 | **Budget arithmetic is the tight constraint.** Text-only marketing pages sit near 52 KB gz (`/tools/` = 52.3 KB), calculator pages are 59.7-59.8 KB, `/for-*/` 56.7 KB (`docs/LAUNCH-AUDIT.md`). The Fair Housing lexicon alone is about 5.2 KB gzipped as source (`gzip -c lexicon.ts` = 5,247 B). | `scripts/assert-budget.mjs`, `docs/LAUNCH-AUDIT.md` | A statically imported checker (lexicon + engine + UI, ESTIMATED 8-10 KB gz) would push the page over 60 KB. Load it as a dynamic `import()` island: the oracle explicitly excludes dynamic imports. |
| H8 | **HUD FMR: choose the static dataset (option b).** The HUD API returns `401 {"error":"Unauthenticated"}` without a token, rate-limits at 60 requests, and answered a preflight and a GET carrying `Origin: https://wolfwdavid.github.io` with **no `Access-Control-Allow-*` headers** (probed 2026-12-09). File downloads sit behind an AWS WAF challenge (HTTP 202). | live `curl` probes, this research | Option (a) would need a new BYOK token, a new CSP host, and probably a proxy that the no-backend constraint forbids. Option (b) touches no CSP gate; its gates are the service-worker precache filter, an ESLint fetch allowlist and a data-generation drift check. |
| H9 | **A new public page is a seven-registry change**, and an unlinked route fails the build. | `apps/web/tests/e2e/routes.ts`, `scripts/assert-csp.mjs` `EXPECTED_PAGES`, `scripts/assert-budget.mjs` `HARD`, `scripts/launch-audit.mjs` `PERF_ROUTES`, `SiteFooter.svelte`, `README.md` Routes table, `kit.options.js` (`handleUnseenRoutes: 'fail'`) | Do all three public pages in one phase so the registries are edited once; link each from the footer on day one. |

## Recommended Architecture

No structural change. Each feature slots into an existing seam. The only new top-level pieces are one Dexie table, one static data directory and three core modules.

```
packages/core/src
  renter/badges.ts           NEW  price-dropped + likely-rented (pure)
  finance/sensitivity.ts     NEW  applySensitivity (pure), reuses analyze()
  finance/portfolio.ts       NEW  sum of per-property analyses (integer cents)
  crm/ics.ts                 NEW  RFC 5545 serializer (pure, no deps)
  fair-housing/segment.ts    NEW  segmentText moved from lib/ai/ui (pure)
  markets/fmr.ts             NEW  bedroom mapping, FY labelling, ZIP3 shard key (pure)

apps/web/src/lib
  features/renter/search/ListingCard.svelte        MOD  badge chip in the existing chips row
  features/renter/shortlist/ShortlistCard.svelte   MOD  likely-rented + price-dropped
  features/renter/listing/ListingHeader.svelte     MOD  badges on detail
  features/shared/listings/PriceBadges.svelte      NEW  shared chip component
  features/investor/analyzer/SensitivityPanel.svelte NEW
  features/investor/analyzer/analyzer-page.svelte.ts MOD  add `sensitivity` $state + `adjusted` $derived
  features/investor/portfolio/                     NEW  tables.ts, schema.ts, portfolioRepo.ts, PortfolioPage.svelte, ...
  features/investor/nav.ts                         MOD  add "Portfolio"
  storage/db.ts                                    MOD  version(8)
  storage/backup-registry.ts                       MOD  + INVESTOR/PORTFOLIO_BACKUP_TABLES
  features/agent/tasks/IcsExportButton.svelte      NEW  (beside TodayQueue full variant)
  components/tools/FairHousingChecker.svelte       NEW  marketing-safe island
  content/trust.ts, content/extension-install.ts   NEW  typed content files
  data/hud/fmr-client.ts                           NEW  same-origin shard fetch (ESLint fetch allowlist entry)
  features/shared/markets/FmrBenchmark.svelte      NEW  shown next to RentCast estimates

apps/web/src/routes/(marketing)
  tools/fair-housing-checker/+page.svelte          NEW
  trust/+page.svelte (or never/)                   NEW
  extension/+page.svelte                           NEW

apps/web/static/data/hud-fmr/                       NEW  sharded JSON (excluded from the SW precache)
scripts/gen-hud-fmr.mjs (+ --check)                 NEW  offline generator, same shape as gen-fixtures.mjs
```

### Component Boundaries

| Component | Responsibility | Communicates With |
|-----------|---------------|-------------------|
| `@tran/core/renter/badges` | Decide price-dropped / likely-rented from `PriceEvent[]` + status fields + `now` | `renter/history.ts` (`historyEvents`), `renter/listing-status.ts` |
| `PriceBadges.svelte` | Render the chip; no logic | `ListingCard`, `ShortlistCard`, `ListingHeader` |
| `@tran/core/finance/sensitivity` | Apply rent %, rate points, vacancy points to a `DealInputs` copy | `finance/analyze.ts` (unchanged) |
| `SensitivityPanel` | Three sliders + baseline vs adjusted headline metrics | `AnalyzerPageState`, `components/ui/slider` |
| `portfolioRepo` | CRUD on the new table, tombstones, validation | `getDb()`, `portfolio` table, `dealRecordSchema` pieces |
| `@tran/core/crm/ics` | `tasks + contact names + now -> string` | `agent/types.ts` |
| `IcsExportButton` | Read open tasks and contacts, download `.ics` | `tasks-repo.listOpenTasks`, `contacts-repo`, `downloadText` |
| `FairHousingChecker` | Textarea, run `checkFairHousing`, mark findings, apply alternatives | `@tran/core/fair-housing` only |
| `data/hud/fmr-client` | Fetch one ZIP3 shard from `'self'`, memoize in memory | `static/data/hud-fmr/`, `@tran/core/markets/fmr` |
| `FmrBenchmark` | Show "HUD FMR for this ZIP and bedroom count" with fiscal year | renter `RentEstimateResult`/`ZipMedianResult`, investor `EstimateResult` |

### Data Flow

- **Badges:** gateway row (`Listing`, already cached or fixture) -> `toRawHistory(row.history)` -> `historyEvents` -> `priceDropBadge(events, now)`; `likelyRentedBadge(row, events, now)`. 0 gateway calls, 0 writes. `now` is injected (same convention as `listingStatus(row, now)`).
- **Sliders:** `form` ($state) -> `parseForm` -> `parsed.inputs` -> `analyze` = baseline (unchanged). `sensitivity` ($state, NOT part of `form`) -> `applySensitivity(parsed.inputs, sensitivity)` -> `analyze` = adjusted. Only the baseline feeds autosave, `dealSnapshot`, Save, memo facts and print.
- **Portfolio:** DealCard "Mark as owned" copies a deal's `inputs` into a new `portfolio` row (a copy, not a reference); the page recomputes every figure with `analyze` and sums with `finance/portfolio.ts`.
- **.ics:** `listOpenTasks()` + contacts -> filter (live, open, `!sample`, contact exists) -> `buildIcs` -> `downloadText(filename, text, 'text/calendar;charset=utf-8')`.
- **Fair Housing page:** prerendered prose and the empty island shell; on first interaction (or `onMount` after idle) `import('…/FairHousingChecker.svelte')` loads lexicon + engine; nothing leaves the page, nothing is stored.
- **HUD FMR:** estimate component has a ZIP + bedrooms -> `fmr-client.load(zip3)` -> `fetch(asset('data/hud-fmr/<zip3>.json'))` from `'self'` -> in-memory Map -> `FmrBenchmark`. 0 RentCast calls, no ledger row, no Dexie row.

## Per-feature integration

### 1. Renter badges: "price dropped" and "likely rented"

**Where history lives (confirmed).**
- Row type: `Listing.history: PriceEvent[]` (`date`, `event`, `price`, `removedDate?`), plus `status`, `listedDate`, `removedDate`, `lastSeenDate`, `daysOnMarket`. Mapper: `apps/web/src/lib/data/rentcast/mappers.ts` `history()`. Schema: `rentcast/schemas.ts` `history: z.nullish(z.record(...))`.
- Persisted copies that already hold it: the RentCast response cache (`apiCache.body`), the shortlist snapshot (`ShortlistItem.listing`, zod `looseObject` keeps `history`), and `PriceHistory.svelte` already renders it on the detail page.
- Derivation helpers that already exist: `toRawHistory` (`features/renter/listing/history.ts`), `historyEvents` / `historySummary` (`packages/core/src/renter/history.ts`; `rent-changed` events carry a signed `change`), `listingStatus` (`renter/listing-status.ts`), `diffSnapshots().priceChanged / .gone` (`packages/core/src/alerts/diff.ts`).

**Verdict: 0 RentCast calls, no schema change, no new fixtures required.** ASSUMPTION: live RentCast search payloads include `history` per listing (the schema marks it nullish, the code and fixtures treat it as present; the user's brief says "already stored"). Mitigation: when `history` is empty the badge simply does not render; add one E2E row with a live-shaped payload lacking history.

**Reuse:** `historyEvents`, `listingStatus`, `ListingStatusChip` styling (same chip anatomy), `ListingCard` chips row (`hasChips` expression), `ShortlistCard` `statusRow`/`newer` logic, `formatRent`/`formatMonthDay` from `@tran/core/renter/format`.

**New:**
- `packages/core/src/renter/badges.ts`: `priceDropBadge(events, now, windowDays = 14)` returns `{ from, to, on } | null` for the most recent negative `rent-changed` event inside the window (compare by UTC day like `utcDayDiff` in `renter/filters.ts`). `likelyRentedBadge(row, events, now, windowDays = 30)` fires when `row.status === 'Inactive'` or `removedDate` is set AND the last history event is not `relisted` after that removal. Export through the existing `./renter/*` mapping (no `package.json` change needed: `"./renter/*": "./src/renter/*.ts"`).
- `apps/web/src/lib/features/shared/listings/PriceBadges.svelte` (shared folder, already in `RENTER_SCOPES` banned-terms).
- Wiring: `ListingCard.svelte` (add to `hasChips`), `ShortlistCard.svelte` (use the already-computed `newer ?? row`), `ListingHeader.svelte` on detail, and the "no longer listed" count in saved-search rows (`SavedSearchRow.svelte`) if wanted.

**Where each badge can appear (H2):** price-dropped works everywhere a row has history, including live search results. Likely-rented only on shortlist, detail and cached by-id rows. Do not add a "likely rented" filter to search; Active-only results would never match it.

**Gate interactions:**
- `scripts/lib/banned-terms-rules.mjs` `RENTER_BANNED` forbids "is available", "still available", "market value", "good deal", "bargain", "appraised". Neither badge label collides, but the tooltip copy for likely-rented must say "RentCast no longer lists it; it may have been rented or taken down" and never imply availability. Run `pnpm banned` after writing copy.
- Unit tests: table-driven cases against the existing fixture shapes (price drop inside/outside window, drop then rise, relist after removal, `Inactive` with no `removedDate`). Add two hand-authored fixture rows only if the existing 16 multi-event rows do not cover "drop inside the window" relative to the fixture anchor `2026-10-01` (`gen-fixtures.mjs --check` pins the file, so any edit goes through the generator).
- URL-state (`renter/url-state.ts`) is untouched; do not add a badge filter in this milestone.

### 2. Investor sensitivity sliders (rent, rate, vacancy)

**Where the pure math lives (confirmed):** `packages/core/src/finance/analyze.ts` `analyze(inputs: DealInputs): DealAnalysis`, integer cents plus `mulBps`. UI state: `features/investor/analyzer/analyzer-page.svelte.ts` (`AnalyzerPageState`, `parsed` and `analysis` are `$derived`). Display: `ResultsPanel.svelte` (pure rendering of a `DealAnalysis`).

**Design: transform the inputs, never the math.**
```typescript
// packages/core/src/finance/sensitivity.ts
export interface Sensitivity { rentPct: number /* -20..+20, integer */; rateBps: number /* -300..+300 */; vacancyBps: number /* -1000..+1000 */ }
export const NEUTRAL: Sensitivity = { rentPct: 0, rateBps: 0, vacancyBps: 0 };
export function applySensitivity(i: DealInputs, s: Sensitivity): DealInputs {
  // rent: mulBps(i.rentCents, 10_000 + s.rentPct * 100)
  // rate: mortgage with annualRatePct !== null -> annualRatePct + s.rateBps / 100 (cash or blank rate: unchanged, UI disables the slider)
  // vacancy: kind 'vacancy' pct line -> bps clamp(0, 10_000); if no vacancy line exists, no-op and slider disabled
  return { ...i, rentCents, financing, expenses };
}
```
Page state adds `sensitivity = $state(NEUTRAL)` and `adjusted = $derived(parsed.inputs ? analyze(applySensitivity(parsed.inputs, this.sensitivity)) : null)`. `analyze` is called twice; both are O(expense lines) so no performance concern.

**Boundaries that keep it correct:**
1. `sensitivity` is NOT a field of `AnalyzerForm`. `dealSnapshot(form)` and `draft()` therefore ignore it: dragging a slider never marks a saved deal "unsaved", never autosaves, never reaches `dealsRepo`. (Reset on `load/openDeal/reset`.)
2. **Memo and print stay on the baseline.** `memo-facts-for-deal.ts` and `finance/memo-facts.ts` feed a numeric post-check that flags any number not in the analysis; adjusted numbers must never enter memo facts or the printout.
3. Use integer steps (rent 1 %, rate 25 bps, vacancy 100 bps) and divide only at the boundary, so `annualRatePct` is computed once from integers. Add a `fast-check` property in the style of `finance/arbitraries.ts`: `applySensitivity(i, NEUTRAL)` deep-equals `i`, and `analyze` of it equals the baseline.
4. Reuse `components/ui/slider/slider.svelte` (thumb ARIA via `thumbProps`). Copy the lesson of the affordability slider bug fixed in `e88d511` (`AffordabilityCalculator.svelte` resets `tried` from a `$effect` on `high`): derive from the baseline, keep the reset keyed on the baseline's value, and mutation-test it (the carried v1.2 item "mutation-prove the affordability slider's once-only guard" is the same trap).
5. Provide a visible number next to each slider (sliders alone fail the "WCAG AA" and screen-reader bar) and an `announce()` on settle (debounce like `SETTLE_MS = 300` in `AffordabilityCalculator`).

**New:** `finance/sensitivity.ts` (+ test), `SensitivityPanel.svelte` (compact table: baseline vs adjusted cash flow, cap rate, cash-on-cash, DSCR using `@tran/core/format` `usd/pct/ratio` like `DealCard`), a reset button. **Modified:** `analyzer-page.svelte.ts`, `AnalyzerPage.svelte` (mount panel under `ResultsPanel`). No Dexie, no fixture, no CSP, no new route (`/investor/analyze/` stays), so no budget row (portal routes are not budget-gated). `INVESTOR_BANNED` applies: label results "if rent were X" and never "good deal / we recommend".

### 3. Investor owned-portfolio tracking

**Where it sits:** a new table `portfolio` in a new Dexie `version(8)` block, owned by a new folder `features/investor/portfolio/` that copies the Phase 7 pattern exactly: `tables.ts` (names, stores, backup list, no Dexie runtime import), `schema.ts` (zod/mini record schema), `portfolioRepo.ts` (validated writes, tombstones, `live()` view), page + components, `nav.ts` entry.

**Relationship to saved deals (decision):** a portfolio row is a copy, not a pointer. Rationale: `deals` is a worksheet whose outputs are recomputed from inputs and whose deletion tombstones memo artifacts in the same transaction (`dealsRepo.deleteDeal`); coupling an owned property to a deletable worksheet would make "delete my old analysis" silently corrupt the portfolio.
```typescript
interface PortfolioRecord extends Syncable {   // deletedAt omitted on live rows
  name: string; address: string;
  purchasedOn: string;                         // YYYY-MM-DD local
  atPurchase: DealInputs;                      // frozen copy of the deal's inputs
  current: { rentCents: number; expenses: ExpenseLine[] };  // user-edited actuals, same shapes as analyzer
  sourceDealId?: string;                       // soft hint only, never joined on
  analyzerVersion: number;
}
```
`current` is mapped back into a `DealInputs` and run through `analyze`, so cap rate, cash flow, DSCR need no new math. `finance/portfolio.ts` only sums integer cents (monthly NOI, cash flow, cash invested) across live rows. Loan balance and equity are out of scope until an amortization-balance function exists (`finance/amortization.ts` exports only `monthlyPayment`); do not invent one in this milestone.

**Schema and registration changes (all in one plan):**
1. `storage/db.ts`: `this.version(8).stores(PORTFOLIO_STORES)` where `PORTFOLIO_STORES = { portfolio: 'id, updatedAt, deletedAt' }`; add `portfolio!: Table<PortfolioRecord, string>`. Append-only: never edit versions 1-7.
2. `storage/backup-registry.ts`: import `PORTFOLIO_BACKUP_TABLES` (name `portfolio`, label "Owned properties", `schema: portfolioRecordSchema`) into `DEFAULT_TABLES`. Use the built-in list, not `registerBackupTable()` at module load (the comment in `renter/storage/tables.ts` explains why: a backup made before the module loads would silently omit it).
3. No `BACKUP_SCHEMA_VERSION` bump or `migrations[n]` step: Phases 6-9 added tables additively with `migrations` still empty (`packages/core/src/backup/migrations.ts`). ASSUMPTION: importing an older backup that lacks the table is a no-op; confirm in `backup.test.ts` and add a case.
4. Tests that pin the old state and must be updated: `storage/db.test.ts` (`db.verno` toBe(7) appears three times), `storage/backup-registry.test.ts` (`DEFAULTS`), `data/schema-registry.test.ts` (every `TranDb` table is registered or excluded).
5. Backup key scan (`packages/core/src/backup/key-scan.ts`) runs over the new rows automatically; no key ever enters a portfolio row.
6. UI: `/investor/portfolio/` (prerendered shell, `?id=` reads in `onMount` if a detail view is added; keep a single page for v1.3), entry in `features/investor/nav.ts` (`INVESTOR_NAV`), count line in `overview-counts.ts` + `InvestorOverview.svelte`, "Mark as owned" button in `DealCard.svelte`. Route registries: `tests/e2e/routes.ts` `INVESTOR_ROUTES`, `scripts/assert-csp.mjs` `EXPECTED_PAGES`, README Routes table.

### 4. Agent follow-up tasks to `.ics`

**Where tasks live (confirmed):** Dexie `tasks` table (`id, contactId, [status+dueDate], updatedAt, deletedAt`), repo `storage/agent/tasks-repo.ts` (`listOpenTasks`, `listTasksFor`), live views `tasks-live.svelte.ts`, UI `features/agent/tasks/TodayQueue.svelte` (full variant on `/agent/today/`), types `packages/core/src/agent/types.ts` (`Task.dueDate` local `YYYY-MM-DD`, `status`, `sample`). Contacts for names: `storage/agent/contacts-repo.ts`.

**New:** `packages/core/src/crm/ics.ts` and `features/agent/tasks/IcsExportButton.svelte`. Modified: `TodayQueue.svelte` (button in the full variant header), `features/agent/import/csv-export.ts` (generalize `downloadText(filename, text, type = 'text/csv;charset=utf-8')`; or move to `features/agent/export/download.ts`; keep the CSV call sites green).

**Serializer rules (RFC 5545, from the spec, not from a library):** `BEGIN:VCALENDAR`, `VERSION:2.0`, `PRODID`, `CALSCALE:GREGORIAN`; one `VEVENT` per task with `UID:<task.id>@<site host>` (stable so re-importing updates instead of duplicating), `DTSTAMP` (UTC, from injected `now`), `DTSTART;VALUE=DATE:YYYYMMDD`, `DTEND;VALUE=DATE:` next day (exclusive), `SUMMARY`, optional `DESCRIPTION`. Escape `\`, `;`, `,` and newlines in text; fold lines at 75 octets with CRLF + space (fold on UTF-8 byte boundaries, not UTF-16 units); CRLF line endings. Treat a task title as untrusted input: strip CR/LF so a title cannot inject properties, the same class of bug the CSV `escapeFormula` guards. Filter exactly like the contacts CSV export: live rows only, `!sample`, contact must exist. Test with a hand-rolled line-structure assertion and a fold/escape property test; no third-party parser is added.
**Copy trap:** `AGENT_BANNED` in `scripts/lib/banned-terms-rules.mjs` forbids "sync", "inbox connection", "automatically sends", "auto-reply". Say "Download a calendar file (.ics)" and "Your calendar app imports it", never "sync". `downloadText` uses a same-origin blob URL, so no CSP change (the existing comment in `csv-export.ts` says so).
**Privacy:** the file contains contact names; the helper text should say so (the CSV button already carries a helper line as the pattern). No network, no schema.

### 5. Public Fair Housing copy checker (`/tools/fair-housing-checker/`)

**What exists:** deterministic engine `packages/core/src/fair-housing/` (`checkFairHousing`, `applyAlternative`, `LEXICON` 23 KB source, `suite.ts` test corpus), findings UI in `lib/ai/ui` (`FairHousingText`, `FindingsSummary`, `FindingPopover`, `FindingDetails`) built for the gated generation panel. The engine is pure and offline.

**Route placement:** `routes/(marketing)/tools/fair-housing-checker/+page.svelte` so it inherits the marketing layout, header, footer and the automatic sitemap glob (`lib/seo/sitemap.ts` lists every `(marketing)/**/+page.svelte`). Put the hub link in `content/tools/hub.ts`/footer "Tools" column. Do not use `(public)`: that group is chrome-free, `noindex` and excluded from the sitemap (it exists for agent leads).

**Import boundary (H6):** the route and its components may import only `@tran/core/fair-housing`, `components/ui/*`, `seo/*`, `content/*`. Therefore:
- Move `segmentText` (pure, 15 lines) from `lib/ai/ui/panel-controller.ts` to `packages/core/src/fair-housing/segment.ts`; `panel-controller.ts` re-exports it so existing AI tests and `FairHousingText` stay untouched.
- Build `components/tools/FairHousingChecker.svelte` (inside the `MARKETING_SAFE` ESLint glob, so the lint rule keeps it clean). Findings list as plain `<mark>` + an inline explanation list (reuse `Finding.explanation`, `categoryLabel`, `source`, `alternative` fields) instead of the bits-ui Popover: a popover per finding is the heavy part of the existing UI.
- Disclosure copy: "A word list, not legal advice; passing it does not make copy compliant." Reuse the existing `legal/fair-housing` statement's tone. `BANNED` global terms apply.

**Budget (H7):** the route's initial JS must stay inside the 60 KB `HARD` gate. Pattern: prerender prose and an island shell; `onMount`/first-focus `import('#lib/components/tools/FairHousingChecker.svelte')` (same technique as `LazyMap.svelte` and `data/fixtures/load.ts`). `scripts/assert-budget.mjs` counts `modulepreload`, `<script src>`, inline-boot `import()` targets and static-import closures; it does not count dynamic `import()` from components. Honesty note: this keeps the oracle green, but the checker chunk is still downloaded when the user interacts; document it in the plan so the "per-route JS budget" claim is not gamed (`budget-transfer.spec.ts` measures real transfer; check whether it should include the lazy chunk). Measure early with a throwaway build (first task of the phase). ESTIMATE only: lexicon about 5 KB gz + engine/pattern about 2 KB + component about 2-3 KB = 9-10 KB, against about 8 KB of headroom on a text-only page. Also confirm the shared-chunk effect called out in `content/tools/meta.ts`: modules shared between two pages become their own chunk and count against every page that loads it.
**Registries:** see "Registering a new public page" below. Add the route to `HARD` in `assert-budget.mjs` (and its `assert-budget.test.ts` fixtures) so the page is actually gated, otherwise it is silently skipped ("Every other route is skipped").
**Tests:** reuse `FAIR_HOUSING_SUITE` from core in a page-level E2E (type a known-bad phrase, expect a mark; type a neutral phrase, expect none), plus axe in both base paths. No network at all: the existing `third-party.spec.ts` and `no-network` unit tests continue to apply.

### 6. "What Tran never does" trust page

A static marketing page: typed content file `lib/content/trust.ts` (array of `{ title, body, evidence }` where `evidence` names a repo test or file), rendered by a small marketing-safe component; zero client JS beyond the shared shell (target about 52-53 KB gz like `/tools/`). Route `routes/(marketing)/trust/+page.svelte` (name decision for the roadmap, e.g. `/never/`); link from the footer Legal or Learn column and from the privacy page.
**Content must be verifiable, not aspirational.** Source each claim from existing validated requirements: no scraping or MLS (PROJECT Out of Scope), no auto-send (`lib/ai/exits.ts` is the only `mailto:`/clipboard site, enforced by `import-graph.ts`), keys never in backups/logs/URLs (`backup/key-scan.ts`), extension makes no network requests (EXT-03), no tracking scripts (`third-party.spec.ts`), no brokerage/valuation/advice claims (`banned-terms.mjs`), human-in-the-loop outreach. Each claim gets one unit or E2E test that pins its wording to the guarantee (pattern: `disclaimers.spec.ts`, `privacy-shared-origin.spec.ts`). Write this page LAST in the phase and re-read it against the shipped features (the HUD static-data decision keeps "your ZIP never leaves your browser" true; option (a) would have broken it).
**Gates:** `pnpm banned` scans `routes` and `lib/content` globally; `JSON-LD`/OG via `SeoHead` (`ogImage` default is fine; a dedicated card would need a new `routes/og/<name>.png/+server.ts`, skip). Add `trust/` to `HARD` in the budget oracle (cheap, keeps it text-only).

### 7. On-site extension install page (`/extension/`)

**Existing sources of truth:** `docs/EXTENSION-INSTALL.md` (pinned by `scripts/extension-docs.test.ts`: heading order, load-unpacked, checksums, reload, updating, banned words `block|remove|official|Zillow's`, the exact line "Not affiliated with or endorsed by Zillow Group."), the footer link to `https://github.com/wolfwdavid/tran_real_estate/releases`, and the privacy section `#browser-extension` (pinned by `tests/smoke/extension-link.smoke.ts`; the extension's `PRIVACY_URL` points there). The zip is `sponsored-listing-filter-<version>-chrome.zip` plus `SHA256SUMS.txt` on an `ext-v<version>` release (current `apps/extension/package.json` version `0.1.0`).
**Design:**
- Content file `lib/content/extension-install.ts` holding the steps (one copy), imported by the page. Extend `extension-docs.test.ts` with a parity test: every step heading in the content file appears in `docs/EXTENSION-INSTALL.md` in the same order, so the two cannot drift.
- Download link: a plain `<a href>` to the Releases page (`rel="external"`, as the footer does). A navigation is not a `connect-src` request, so **no CSP change**. Do NOT call the GitHub API to show the latest version: that would need `https://api.github.com` in `connect-src` (a reviewed two-file diff in `csp-policy.js` and `assert-csp.mjs`) and adds a third-party data flow for no value. If a version number is wanted, read it at build time into a `define` constant the way `__SITE_URL__` is injected (see `vite.config.ts`), or omit it. ASSUMPTION: `releases/latest` resolves to the newest `ext-v*` release only while no non-extension release exists; link to the releases list to be safe.
- Copy rules: the extension "dims" and "reveals"; never "block/remove/official"; keep the Zillow non-affiliation sentence; do not reference other store listings (Edge Add-ons was dropped 2026-11-20).
- Prerendered static page, no JS beyond the shell (about 52 KB gz). Add to the `HARD` list.

### 8. HUD Fair Market Rent benchmarks (the new data source)

**Join-key problem (confirmed in code):** the `Listing` domain type carries `zipCode`, `city`, `state` but no county or FIPS (`packages/core/src/listings/types.ts`), and `RentEstimate` has only `subjectAddress`. HUD publishes Basic FMRs by county/metro and Small Area FMRs (SAFMR) by ZIP. So the lookup key must be the ZIP, and the dataset generation step must map ZIP to HUD area. ASSUMPTION (not verifiable, WAF blocked the file pages and `huduser.gov/portal/dataset/*` returned empty bodies to the fetch tool): FY2027 files are published and the HUD-USPS ZIP crosswalk is obtainable with a free build-time token. Needs a research spike before planning.

**Comparison against this codebase's gates:**

| Gate / concern | (a) New provider behind the gateway, new `connect-src` host | (b) Static dataset, lazily fetched asset (RECOMMENDED) |
|----------------|-------------------------------------------------------------|---------------------------------------------------------|
| Browser feasibility | **Blocked as observed 2026-12-09:** `https://www.huduser.gov/hudapi/public/fmr/*` answered `401 Unauthenticated` without a bearer token, and neither the OPTIONS preflight nor the GET returned any `Access-Control-Allow-*` header, so a cross-origin call with an `Authorization` header cannot succeed from `wolfwdavid.github.io`. Rate limit header `X-RateLimit-Limit: 60`. | Not applicable: same-origin `fetch`. |
| User secret | Needs a HUD API token: a sixth BYOK key (`PROVIDERS` in `packages/core/src/providers.ts`; `scripts/provider-hosts.test.ts` pins "exactly five providers"), vault card, forget-all, passphrase lock, key-scan exemptions. | None. |
| CSP | `csp-policy.js` AND `scripts/assert-csp.mjs` `CONNECT` must change in one commit; `provider-hosts.test.ts`, `csp.spec.ts`, `csp.smoke.ts`, privacy page and `docs/` all pinned to the 7-host list. | `connect-src 'self'` already allows it. Zero CSP diff. |
| Privacy/trust | A user's ZIP leaves the browser to a federal host; the privacy page and the trust page both need new disclosure. | ZIP never leaves the device. |
| Gateway/ledger/cache | Would need a new endpoint id in `EndpointId`, TTL, canonical key, `fixture-fetch`, mapper, schema, probe: the gateway is RentCast-shaped (`createRentCastClient`, ledger counts "RentCast calls"). HUD calls would pollute the 50-call meter or need a second ledger. | Bypasses the gateway on purpose: nothing to meter. Provenance is its own small type (do not extend `Provenance.source`; the shortlist zod enum `['rentcast','sample']` and `ProvenanceChip` would all change). |
| JS budget | New client code on portal routes only (not gated). | JSON assets are not JS, so `assert-budget.mjs` never sees them. Keep the loader tiny and lazy. |
| Service worker | n/a | **Gotcha:** `service-worker/index.ts` precaches every file under `static/` via `precacheFiles(assets)` with all-or-nothing `cache.addAll`. Hundreds of shard files would be downloaded at install. Extend `isPrecacheable` in `lib/precache-filter.ts` (unit-tested) to exclude `data/hud-fmr/`; the fetch handler already lets non-precached same-origin GETs go to the network. |
| ESLint | `fetch` allowed only in `lib/data/rentcast`, `lib/ai/providers`, `lib/leads`, `lib/analytics` (`eslint.config.js` lines 15-21). | Add `lib/data/hud` to that allowlist (one config line + `eslint-rules.test.ts` case). |
| Fixtures / sample mode | Sample mode uses invented ZIP3 prefixes 742/702/858 (`scripts/lib/real-data-rules.mjs` `SAMPLE_ZIP3`), so real HUD values would never match. | Same problem, same fix: add `fmr.json` to the fixture set (`fixtures/*.json`, `FixtureSet`, `meta.json counts`, `gen-fixtures.mjs --check`), synthetic values for the 6 sample ZIPs (`metros.json`). Resolve by ZIP3: sample prefixes go to the fixture, everything else to the shard. |
| Data hygiene | n/a | `guard-real-data.mjs` scans `data/` paths for PII; HUD numbers are public federal data (ASSUMPTION: public-domain US Government work, verify terms and attribution wording). It is not RentCast or CoStar data, so the "no real RentCast responses" rule does not apply, but record the source and fiscal year in the file header. |
| Freshness / ops | Live. | Yearly refresh: FY effective 1 October. A `scripts/gen-hud-fmr.mjs` (offline, owner runs with a HUD token and downloaded files; token never committed) with `--check` mirroring `fixtures:check`; show "FY2027, effective Oct 1 2026" on every benchmark so staleness is visible. Note: adding a script to the root `verify` chain requires the README commands table and `readme.test.ts` list to match; prefer extending the existing `fixtures:check` step instead. |
| Offline | n/a | First lookup of a ZIP3 needs the network; offline shows "Benchmark unavailable offline". Acceptable (RentCast data is also online-only). |
| Size (ESTIMATE, LOW) | n/a | Shard by ZIP3 (about 900 files, each roughly 1-3 KB raw, a few hundred KB total), so one lookup transfers about 1 KB gz. Deploy artifact grows by a few MB; confirm against the Pages limits and the `docs/RUNBOOK.md` artifact notes. |

**Recommendation: (b).** Also keep "no new third-party data flow" true for the trust page.

**UI placement (reuse):** renter `fair-rent/RentEstimateResult.svelte` and `ZipMedianResult.svelte` (RentCast estimate and ZIP median) and investor `analyzer/EstimateResult.svelte` (rent estimate under `AutofillButton`). New shared `features/shared/markets/FmrBenchmark.svelte` takes `{ zip, bedrooms }`, shows nothing while loading or when unavailable, and states what FMR is (a program payment standard, not a market rent, a listing price or an appraisal). Mind `RENTER_BANNED` ("market value", "fair market value", "appraised") and `INVESTOR_BANNED`: write "HUD Fair Market Rent" and "benchmark", never "fair market value". It displays beside the estimate and never changes `analyze` inputs or the fair-rent verdict logic. Bedroom mapping lives in `markets/fmr.ts` (studio to 4+; define the 5+ cap explicitly).
**Fixtures for 0-call tests:** the existing `renter-harness.spec.ts` / deny-all network harness permits same-origin GETs; add an E2E asserting the benchmark appears with zero requests to `api.rentcast.io` and zero third-party requests.

## Registering a new public page (checklist, derived from the code)

Each of `/tools/fair-housing-checker/`, the trust page and `/extension/`:

| # | Registry | File | Note |
|---|----------|------|------|
| 1 | Route file | `apps/web/src/routes/(marketing)/<path>/+page.svelte` | Uses `SeoHead` (title, description; OG default). `trailingSlash: 'always'` and `prerender = true` are inherited from `routes/+layout.ts`. |
| 2 | Typed content | `apps/web/src/lib/content/<name>.ts` | Inside `MARKETING_SAFE` ESLint scope, so it cannot import storage, AI, data or portal code. |
| 3 | Footer link | `components/layout/SiteFooter.svelte` | Required: `kit.options.js` has `handleUnseenRoutes: 'fail'` and `prerender.entries: ['*', ...]` crawls links; an unlinked route fails the build (or add it to `entries`). Add its `id` to the footer arrays so `aria-current` works. Also link tools-hub card for the checker. |
| 4 | Sitemap | automatic | `lib/seo/sitemap.ts` globs `(marketing)/**/+page.svelte`. `assert-seo.mjs` `DEFAULT_MIN_URLS = 14` is a floor (now 14; each new page raises the real count to 17); update the floor and `assert-seo.test.ts` fixtures if the floor is made exact. |
| 5 | CSP oracle | `scripts/assert-csp.mjs` `EXPECTED_PAGES` | Add `<path>/index.html` for each page; `assert-csp.test.ts` has counts. The CSP policy itself does not change for any of the three pages. |
| 6 | Budget gate | `scripts/assert-budget.mjs` `HARD` regexes (+ `assert-budget.test.ts`) and `scripts/launch-audit.mjs` `PERF_ROUTES` (+ `launch-audit.test.ts`, which hardcodes route lists) | Without a `HARD` entry the page is skipped. `REPORT` (legal pages) is measured only. Also `docs/LAUNCH-AUDIT.md` regenerates via `pnpm audit:launch`. |
| 7 | E2E route list | `apps/web/tests/e2e/routes.ts` (`MARKETING_ROUTES` or `TOOL_ROUTES`) | `routes-drift.spec.ts` compares built `index.html` files to `ROUTES` and fails on any difference. `ROUTES` also drives the smoke suite (`pnpm smoke:local`) and axe (`a11y.spec.ts`, `a11y.smoke.ts`); live smoke samples one route per group (`LIVE_THIRD_PARTY_SAMPLE`). |
| 8 | Docs | `README.md` Routes table (tests do not enforce the table, but it is a carried-debt item) | Keep it honest. |
| 9 | Banned terms | `pnpm banned` | `routes`, `lib/content` and `lib/components` are all scanned. |

Gates that need no change for these pages: `connect-src`/`form-action` policy, `provider-hosts.test.ts`, service-worker precache (prerendered pages join `prerendered` automatically), `robots.txt`.

## Build order (respects dependencies)

Phase numbering continues at 22.

1. **Phase 22: Public pages** (trust, extension install, Fair Housing checker). Independent of every other feature; edits the shared route registries once; surfaces the budget risk early. Order inside the phase: a throwaway-build size spike for the checker island, then extension page (pure static, parity test with the docs), then the checker (core `segment.ts` move, island, `HARD` entries), and the trust page last so its claims are checked against the code. No schema, no data.
2. **Phase 23: Renter badges + agent `.ics`** (two small, schema-free pure-logic features; can be two plans in parallel). Core modules first, UI second.
3. **Phase 24: Investor sensitivity sliders.** Schema-free; must land before HUD because both touch `AnalyzerPage`/`EstimateResult`; and before the portfolio only by convenience.
4. **Phase 25: Portfolio.** The single Dexie bump (v8) plus backup registration and the three pinned test updates. Depends on the deal schema only (copy of `DealInputs`). Doing it after sliders keeps `investor` nav and overview edits sequential.
5. **Phase 26: HUD FMR.** Starts with a research spike (obtain FY2027 files, confirm terms, confirm ZIP-to-area method and sizes), then generator + fixtures + SW precache filter + ESLint allowlist, then UI in renter and investor estimate components. Last because it has the most uncertainty and touches the most shared gates, and it benefits from the trust page already stating the data-flow rules.

**Research flags**
- Phase 26 (HUD): needs deeper research. The data-acquisition path, file formats, ZIP-to-area crosswalk, terms/attribution and shard sizes are unverified (LOW).
- Phase 22 (Fair Housing island): needs a measurement spike before planning commits to a size; everything else there is standard patterns.
- Phase 25: standard patterns (copy the Phase 7 tables module), watch the three pinned tests.
- Phases 23, 24: standard patterns; Phase 24 needs a mutation test on slider reset logic.

## Patterns to Follow

### Pattern 1: Pure core module + thin Svelte wrapper
**What:** All decision logic in `packages/core/src/...` with an injected `now`; Svelte components only render. **When:** badges, sensitivity, ICS, FMR mapping. **Example:** `listingStatus(row, now)` in `renter/listing-status.ts`.

### Pattern 2: Additive Dexie block + built-in backup registration
**What:** a `tables.ts` with no runtime Dexie import, a zod record schema, `version(n+1).stores(...)`, and an entry in `DEFAULT_TABLES`. **When:** portfolio only. **Example:** `features/investor/deals/tables.ts`.

### Pattern 3: Lazy island on a gated route
**What:** `import()` from `onMount` for anything heavy on a `HARD`-gated page. **When:** Fair Housing checker. **Example:** `features/shared/listings/map/LazyMap.svelte`.

### Pattern 4: Download via blob, no CSP change
**What:** same-origin object URL plus a temporary `<a download>`. **When:** `.ics`. **Example:** `downloadText` in `features/agent/import/csv-export.ts`.

## Anti-Patterns to Avoid

| Anti-pattern | Why bad | Instead |
|--------------|---------|---------|
| Putting slider state inside `AnalyzerForm` | Marks saved deals unsaved, autosaves hypotheticals, can leak into memo facts and the print page | Separate `$state` outside `form`; memo and print read the baseline only |
| Adding a bits-ui popover per finding to the public checker | Pulls the heaviest UI dependency onto a budget-gated page | Inline mark + explanation list, lazy island |
| Gating HUD through `DataGateway` | RentCast-shaped ledger/meter; would corrupt call counts or demand a second ledger | Separate same-origin loader with its own provenance type |
| Referencing a `Deal` from a portfolio row | Deleting a worksheet corrupts owned-property history (deal delete tombstones memos) | Copy inputs at "Mark as owned" |
| Calling the GitHub API for the extension version | New `connect-src` host, third-party flow, no value | Plain link to Releases, optional build-time constant |
| Shipping hundreds of JSON files under `static/` unfiltered | Service-worker install `cache.addAll` downloads all of them (all-or-nothing) | Extend `isPrecacheable` and its test |
| Importing `#lib/ai/ui/*` from a marketing route | ESLint `MARKETING_FORBIDDEN` fails and the import graph drags `@tran/core/ai` | Move pure helpers to core, new marketing-safe component |

## Scalability Considerations

| Concern | Now (single user, local) | Notes for this milestone |
|---------|--------------------------|--------------------------|
| Portfolio rows | tens | `id, updatedAt, deletedAt` index is enough; sums are O(n) |
| ICS size | hundreds of tasks | build string in memory, fine |
| FMR shards | ~900 files, ~1 KB per lookup | memoize per ZIP3 in memory; never Dexie |
| Badge compute per list render | 500 rows x small history | pure and cheap; compute in `$derived` per card |

## Confidence Assessment

| Area | Confidence | Reason |
|------|------------|--------|
| History data location and badge derivation (H1, H2) | HIGH | Read mapper, schemas, core history module, fixtures, request builder |
| Sliders (H3) | HIGH | Read `analyze`, types, page state |
| Portfolio and Dexie (H4) | HIGH | Read `db.ts`, registry, tests that pin version 7, Phase 7 tables module |
| ICS (H5) | HIGH for placement, MEDIUM for RFC details (written from the RFC, not a library) |
| Public pages registration (H9) | HIGH | Read every registry named; did not run `pnpm verify` |
| Fair Housing page budget (H7) | MEDIUM | Sizes estimated from source gzip; no build was run |
| HUD (H8) | MEDIUM | API behaviour probed live once (401, no CORS headers); file formats, terms, FY2027 contents unverified |

## Gaps to Address

- ASSUMPTION: live RentCast search payloads carry `history` (schema nullish; fixtures always do). Verify with one real-key call during phase UAT, or accept that the badge is absent when history is absent.
- ASSUMPTION: older backups without the `portfolio` table import cleanly (no migration step). Add a test.
- Measure the real gz size of the lazy checker chunk and decide whether `budget-transfer.spec.ts` should count it.
- HUD: file URLs, ZIP-to-area crosswalk method, SAFMR vs Basic FMR coverage, attribution wording, shard sizes and deploy-artifact impact.
- Whether the "likely rented" label should keep the word "rented" (owner copy decision; RentCast removal also covers withdrawn listings).

## Sources

- Repository code and configs read for this document (paths cited inline), commit state at 2026-12-09.
- `docs/LAUNCH-AUDIT.md` performance table (per-route gz sizes).
- Live HTTP probes of `https://www.huduser.gov/hudapi/public/fmr/listStates` (401, `X-RateLimit-Limit: 60`, no CORS headers) and a file path under `/portal/datasets/` (HTTP 202, `x-amzn-waf-action: challenge`), 2026-12-09. MEDIUM (single observation).
- HUD USER FMR dataset page `https://www.huduser.gov/portal/datasets/fmr.html` (could not be read by the fetch tool; content not verified).
- Web search results on FY2027 FMR publication (Federal Register notice, Novogradac coverage), LOW confidence for details.
