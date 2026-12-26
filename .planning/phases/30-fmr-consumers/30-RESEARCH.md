# Phase 30: FMR Consumers - Research

**Researched:** 2026-12-25
**Domain:** Svelte 5 UI over the Phase 29 static HUD data layer; frozen snapshot record extension
**Confidence:** HIGH (everything below was read from the repo this session; no external library work in this phase)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
D-01 to D-22 as written in `.planning/phases/30-fmr-consumers/30-CONTEXT.md` (copy verbatim there; the planner must read that file). Summary of the binding ones:
- D-01/D-02: Small Area figure is the main line with the metro figure on a smaller second line; no Small Area figure means the metro figure plus one note.
- D-03: `safmr.json` fetched automatically once a ZIP that needs it is shown; `needsSafmr` false never fetches.
- D-04: both callers of the shared block (investor Deal Analyzer, renter Fair Rent Check).
- D-05/D-06/D-07: spans = one plain line, no figure, no area names; not on file = existing line; load failure = "could not be loaded" + "Try again", never "not on file", never the metro figure in its place.
- D-08..D-11: history opens from a "Show past years" control, in place, `history.json` fetched on first open; one row per fiscal year x five bedroom columns, selected size marked; area-level caption naming the HUD area; gap year keeps its row, cells read "Not comparable" plus a short note.
- D-12..D-15: seventh section row "HUD Fair Market Rent", ticked by default; block follows the app rule; all five sizes as a small table; current fiscal year only, no history in the snapshot.
- D-16..D-22: caveated benchmark, no scoring/voucher-eligibility/AI text, no trend/forecast wording; attribution + "not a CMA or appraisal"; one optional frozen `fmr` key in `SNAPSHOT_RECORD_KEYS`/`snapshotViolations`, kept out of the AI prompt facts, no Dexie bump; whole files only, no ZIP/area/state in URLs, no precache; lookups from `@tran/core/markets`; `historyRows(history, areaCode, fiscalYear)` and `lookupSmallArea` fiscal-year contracts; e2e asserts exact URLs with empty query for `safmr.json` and `history.json`.

### Claude's Discretion
Wording of every new line (within banned-terms and D-16); how sample (keyless) mode avoids `not-on-file`; what building a snapshot does when FMR files fail (must still save, block omitted or "unavailable", never a guess); loading and retry mechanics; extend `FmrBenchmark`/`FmrView` vs sibling components; shape of the frozen `fmr` key; table markup and narrow-screen layout.

### Deferred Ideas (OUT OF SCOPE)
Naming candidate areas for a spanning ZIP (data change); link to HUD's lookup page on the "not on file" line; five-year history inside the Market Snapshot.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| DATA-10 | Small Area FMR for the listing's ZIP as a separate caveated line, area fallback | `lookupSmallArea` + `loadHudSafmr` (both exist, no caller yet); view-state mapping in section Architecture |
| DATA-11 | Spanning/not-on-file ZIP says so, no guessed figure | `lookupSmallArea` kinds `spans` / `not-on-file`; failure state is a NEW state outside core (D-07) |
| DATA-12 | Up to five fiscal years as a plain per-year table, gaps shown, no trend wording | `historyRows` + `loadHudHistory`; new lazy table component |
| AGT-12 | Snapshot report block, attributed, "not a CMA or appraisal", old snapshots open | seventh section key, optional `fmr` record key; old records read as absent |
</phase_requirements>

## Summary

All lookup logic and both lazy loaders already exist and are tested (Phase 29): `lookupSmallArea`, `needsSafmr`, `historyRows` in `packages/core/src/markets/fmr.ts`; `loadHudSafmr` / `loadHudHistory` (memoised, resolve `null` on failure, fixed `asset('data/hud-fmr/<file>.json')` URL, exported from `#lib/data/index.ts`). Nothing in the UI calls them yet. Phase 30 is therefore UI wiring plus one record-schema extension, and it should not touch `packages/core` logic or the loaders (one exception: a failed `safmr.json` load is indistinguishable from "file missing" inside `lookupSmallArea`, so the "could not be loaded" state (D-07) must be decided in the component from the loader's `null`, before calling core).

Three traps are hard facts from the code. (1) `lookupSmallArea(fmr, null, zip, col)` returns `not-on-file` for any ZIP whose area is not in `noSmall`, and `sampleFmrData` never sets `noSmall`, so sample mode would show "not on file" for every sample ZIP unless sample mode stays on `lookupFmr` or the sample data gets `noSmall` covering all its areas. (2) The studio banned-terms gate (`STUDIO_BANNED`) bans the case-sensitive acronym `CMA` everywhere under `features/studio/` and the print route; AGT-12's "not a CMA or appraisal" must be written out ("not a comparative market analysis or an appraisal"), the same way `report-copy.ts` already does. (3) `SnapshotRecord`/`snapshotViolations` reject unknown top-level keys, so the `fmr` key must be added to `SNAPSHOT_RECORD_KEYS` or `addSnapshot` throws `SnapshotPrivacyError`; the key tree also must avoid `FORBIDDEN_SNAPSHOT_KEYS` names (`raw`, `response`, `logo`, `photos`, ...).

**Primary recommendation:** Extend `FmrBenchmark.svelte` (data/state owner) and `FmrView.svelte` (pure view) in place; add one lazy `FmrHistory.svelte` loaded via dynamic `import()` on first open; add `fmr` as an optional record key and `hudFmr` as a seventh section key; build the `fmr` value at save time from the same core functions with a "figures or a reason" discriminated union; never bump Dexie.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| ZIP to Small Area/metro/spans decision | Browser (pure fn in `packages/core`) | — | No server; `lookupSmallArea` already pure |
| Fetch of fmr/safmr/history | CDN/Static (same-origin JSON) | Browser loaders | Whole files, no query, no precache (D-19) |
| Load-failure vs not-on-file distinction | Browser component | — | Core cannot see fetch failures; component maps loader `null` |
| History table | Browser (lazy component) | — | Fetched on first open only |
| Snapshot block data | Browser, at save time | IndexedDB (frozen record) | Print route reads only the record; 0 fetches while printing |
| Print/report rendering | Browser (`print/snapshot` route) | — | `SnapshotReport.svelte` renders only from the record |

## Standard Stack

No new packages. Everything uses what is installed (Svelte 5 runes, zod/mini already in loaders, Dexie 4 unchanged, Vitest 5 + vitest-browser-svelte, Playwright). `### Package Legitimacy Audit`: not applicable, no external packages installed by this phase. [VERIFIED: codebase]

Reuse, do not rebuild: `usd` from `@tran/core/format`, `announce` (shared polite announcer), `ExternalLink`, `ProvenanceChip`, `PROVENANCE_BASE`, `Button` from `#lib/features/shared/data/platform-ui.ts`, the investor grid's real-`<table>`-with-caption markup, the studio report `table` snippet in `SnapshotReport.svelte`.

## Architecture Patterns

### Data flow

```
ZIP + bedrooms (props) --> fmrPlan(zip,bed,sample)
   none/unknown/over --> view states as today
   lookup(real) --> load fmr.json (loadHudFmr, existing effect)
        |--> needsSafmr(fmr,zip)? no  --> lookupFmr -> 'figure' (metro) [+ D-02 note: "no Small Area figure for this ZIP"]
        |                          yes --> loadHudSafmr() (auto, once)
        |                                    null  --> state 'safmr-failed' (+ Try again -> reset + reload)
        |                                    data  --> lookupSmallArea(fmr,safmr,zip,col)
        |                                         safmr          --> main line + metro second line
        |                                         metro-fmr-only --> metro figure + D-02 note
        |                                         spans          --> D-05 line
        |                                         not-on-file    --> FMR_UNKNOWN
   lookup(sample) --> metro-only path (see Pitfall 1)
   user opens "Show past years" --> import('./FmrHistory.svelte') + loadHudHistory()
        --> historyRows(history, areaCode, fmr.fiscalYear) --> table; [] => "history not available" (not a table of zeros)
Snapshot save --> same chain once for the saved ZIP + all five columns --> record.fmr (frozen) --> SnapshotReport prints it
```

### Recommended structure

```
apps/web/src/lib/features/shared/fmr/
  FmrBenchmark.svelte     # extend: load safmr, derive new view states, holds fmr/safmr data
  FmrView.svelte          # extend: second metro line, notes, retry button, history control slot
  FmrHistory.svelte       # NEW, dynamic import only: <table> with caption, scope headers
  copy.ts                 # new strings (all pinned by copy.test.ts)
  smallArea.ts (optional) # pure: view-state mapping shared by FmrBenchmark and the snapshot builder
apps/web/src/lib/features/studio/snapshot/
  fmr-block.ts            # NEW pure: buildFmrBlock(fmr, safmr, zip) -> SnapshotFmr (all 5 columns)
  SnapshotFmrBlock.svelte # NEW (or inline in SnapshotReport): print table + attribution
```

Put one pure function (view-state from `{plan, fmr, safmr, safmrFailed}`) where both the live block and the snapshot builder call it, so spans/not-on-file/metro-only wording cannot drift between app and report (D-13).

### Existing contract facts the planner must honor

- `FmrView` is pure (no async); `FmrBenchmark` owns async. `FmrViewState` is a union in the module script; add kinds (`safmr`, `metro-fallback`, `safmr-failed`) rather than flags. The figure line text is built by `fmrLineHud` and split on the bold "{amount} a month" run via `lastIndexOf`; a second line for the metro figure needs its own builder, not a reuse that breaks the split.
- The existing `data-fmr-state` attribute values (`figure`, `over`, `spans`, `unknown`, `loading`, `none`) are asserted by `hud-fmr.spec.ts` and `fmr.ssr.test.ts`. Keep them stable for old states; add new values only for new states.
- The block already announces settled lines through the shared announcer with a de-dup (`lastSpoken`). The new lines must feed the same `spoken` derivation or the Small Area figure, which arrives after the metro line, will be silent for screen readers (WCAG 4.1.3). Note this announces twice (metro first, then Small Area); acceptable, but do not announce the loading state.
- `FmrBenchmark` today retries a failed `fmr.json` load on the next plan change and shows `unknown`. D-07 requires a distinct failed state for `safmr.json` with a Try again control; the existing `fmr.json` failure path (shows unknown) is out of scope to change but should be noted as inconsistent. Do not widen the phase silently; at most keep behaviour.
- `loadHudSafmr` clears its memo on failure, so Try again is: clear the component's `failed` flag and call it again. No `reset...Memo` call needed. For tests, `resetHudSafmrMemo` / `resetHudHistoryMemo` exist.
- Late responses: keep the Phase 26 rule (view derives from the CURRENT plan plus held data). Hold `safmr` and `history` in `$state`, never inside an async continuation keyed to an old ZIP.

### Snapshot facts

- Section keys: `SNAPSHOT_SECTION_KEYS` in `apps/web/src/lib/storage/studio/types.ts` (6 keys). Add `'hudFmr'`. Consumers of that array (all must be re-checked): `SnapshotSectionToggles.svelte` (`DEFAULT_INCLUDE`, `SECTION_ROWS`, `DATA_SECTION_KEYS`, `toggleSection` ordering), `save-gate.ts` line ~150, `fixtures/sample-snapshot.ts` line 180, plus tests (`snapshot-components.test.ts`, `save-gate.test.ts`, `build-record.test.ts`, `snapshot-report.test.ts`, `boundaries.test.ts`). A section-count assertion (six rows) in tests/e2e `snapshot-builder.spec.ts` is likely; grep for `6`/"six" before editing.
- `DATA_SECTION_KEYS` = all keys except `marketNotes`, so `hudFmr` will count as a market-data section for the "choose at least one section" rule by default. Recommend leaving that default (a snapshot with only the HUD block is still a valid report body) but note it is a behaviour decision to confirm; alternative is excluding it.
- Report order: the `SECTION_ROWS` and `SnapshotReport.svelte` order must match; put `hudFmr` after `domInventory` and before the listings summary / notes (notes narrate figures; decide whether notes see FMR: D-18 says kept out of the AI prompt facts, so do NOT pass `fmr` to `buildSnapshotMetrics` or the prompt builder).
- Old records: `options.sections` of an old snapshot lacks `hudFmr` and `record.fmr` is absent. Render guard must be `on.has('hudFmr') && record.fmr` (both). Absent key is not a violation (`snapshotViolations` only flags unknown extra keys). `snapshotRowSchema` (backup import) only checks Syncable + zip/sample/source + violations, so old rows and new rows both validate once the key is whitelisted. A backup EXPORTED from the new version and IMPORTED into an older build would fail on the unknown `fmr` key: a one-line note for the summary, not a blocker.
- No Dexie bump needed: `snapshots` is stored as whole-object rows (indexes unchanged; `db.version(7)` STUDIO_STORES), and the new key is a non-indexed property. `STUDIO_RECORD_SCHEMA_VERSION` stamps the row schema; leave it unchanged unless the backup restore path rejects by version (verify by reading `SyncableSchema` use; none found that depends on it). [VERIFIED: tables.ts, snapshots-repo.ts, db.ts]
- Autosave: `createStudioAutosave('snapshot')` stores `include.sections` in the draft. A draft saved before the change restores with no `hudFmr` (unticked). That is the safe direction; do not auto-add. Check the restore code validates against `SNAPSHOT_SECTION_KEYS` (filtering unknown keys is fine; adding a key is fine).
- Save flow: `SnapshotBuilder.save()` calls `buildSnapshotRecord({...})` then `addSnapshot`. Build the FMR block before that call inside the existing try; if the fetch fails, pass `fmr: null`-equivalent "unavailable" (D-Discretion) and still save. The block must be built from fetched files at save time (not the live `FmrBenchmark` state, which may not be mounted in the Studio). Never guess.
- Suggested frozen shape (all plain data, no forbidden key names, no `raw`/`response`):
  `fmr?: { fiscalYear: number; zip: string; source: 'hud' | 'sample'; kind: 'safmr' | 'metro' | 'spans' | 'not-on-file' | 'unavailable'; rents: readonly [5 ints] | null; metro: { areaName: string; rents: [5 ints] } | null }`
  Five columns are needed because D-14 prints all sizes; `lookupSmallArea` is per column, so call it 5 times (cheap) or add a small core helper. A tuple of `number` is fine under `deepViolations`. `buildSnapshotRecord` deep-freezes everything; keep it JSON-clonable (`structuredClone` is used by `addSnapshot`).
- `report-copy.ts`'s `dataSourcesSentence` builds the "Data sources" line from the record; add a HUD clause when the block is printed (attribution, fiscal year, "not endorsed by HUD").

### Anti-Patterns to Avoid
- `import * as` or a barrel `export *` that drags `FmrHistory` or the snapshot fmr builder into the eager graph; import history with `await import()` at the click handler.
- Importing strings from a big copy module into a route-level file. `copy.ts` under `shared/fmr` is small; keep history/snapshot strings in their own small files (the history copy lives next to `FmrHistory`, so it only loads with it).
- Calling `lookupSmallArea` with `safmr=null` for a failed load and treating `not-on-file` as the answer (that is the exact D-07 violation).
- Deriving "gap" from `rent === null` display as `0` or "-"; D-11 says "Not comparable".
- Using `appraisal`, `value`, `%`, `above`, `below`, `higher`, `lower`, `more than`, `less than` inside `[data-fmr]` (hud-fmr.spec asserts `JUDGMENT` and `COMPARISON` regexes on it). The Small Area vs metro pair sits in the same block: the two figures must be shown side by side with no comparative word. The report block may say "appraisal" (that is AGT-12) since it is outside `[data-fmr]`; do not reuse that sentence in the app block.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| ZIP to figure decision | A new ZIP lookup | `lookupSmallArea`, `needsSafmr`, `historyRows` | 29 D-17: HUD's own table decides; majority/nearest rules are banned |
| Fetching | Another fetch path | `loadHudSafmr`, `loadHudHistory` | Already memoised, validated, constant URL |
| Currency | Own formatter | `usd(dollars * 100)` | Existing use in FmrView |
| Tables | div grids | real `<table>` with `<caption>` and `scope` | Investor grid + report snippet; axe |
| Announcements | own live region | `announce` | Root layout region already exists |

## Common Pitfalls

### Pitfall 1: Sample mode shows "not on file" for every sample ZIP
**What goes wrong:** `sampleFmrData` returns no `noSmall`; `needsSafmr` is true; `lookupSmallArea(sampleFmr, null, ...)` returns `not-on-file`.
**How to avoid:** Keep sample mode on `lookupFmr` (metro-only), skip safmr and the history control for `source === 'sample'` (history.json has no invented areas anyway). That keeps zero HUD fetches in sample mode, which the existing e2e already asserts ("none for sample figures"). Alternative (give the sample `noSmall = all area indexes`) edits `packages/core` and its parity tests for no benefit. Recommend the first.
**Warning signs:** a sample ZIP renders FMR_UNKNOWN; a request to `safmr.json` during a sample run.

### Pitfall 2: Fiscal-year mismatch collapses to "not on file"
`lookupSmallArea` nulls out a `safmr` whose `fiscalYear` differs from `fmr.fiscalYear` and `historyRows` returns `[]` on mismatch. With the committed data all three files should be FY2027, but a stub in tests must set matching years or every ZIP is `not-on-file`. In the UI, an empty `historyRows` must render an explicit "history not available" line, never an empty table. Planner: tests with stub files must use one fiscal year consistently, and one test deliberately mixes years.

### Pitfall 3: Failure indistinguishable from absence
Loader `null` -> component `safmr-failed`; only a loaded `SafmrData` goes to `lookupSmallArea`. A separate, retryable state. A failed history load also needs its own "could not be loaded, Try again" line (D-08 implies it; not spelled out, treat as Discretion and match D-07 wording).

### Pitfall 4: Banned acronym in studio copy
`CMA` (case-sensitive) fails `pnpm banned` anywhere in `features/studio/` or `routes/(print)/print/snapshot/`. Write "comparative market analysis" (existing precedent). Also `shared/fmr/`, `data/hud/`, and `packages/core/src/markets/fmr.ts` are scanned under renter + investor lists + `fair rent` (phrase banned in FMR scope; the heading "Fair Market Rent" is fine, the words "fair rent" are not). `FmrHistory.svelte` and any new file in `shared/fmr/` inherit this scope. New studio files get STUDIO_SCOPE. Spec/test files are excluded from the scan.

### Pitfall 5: Trust page lists only `fmr.json`
`apps/web/src/lib/content/trust/claims.ts` `HUD_FILE_ROW` names only `data/hud-fmr/fmr.json` ("Filter the Network tab by fmr.json", "You enter a ZIP code and a bedroom count"). With two more files fetched, the trust page under-discloses. Update the row (host text, when, seeIt) and its tests (`trust` unit tests and any e2e reading the table, plus `docs` if pinned). The `when` for history is "you open past years".

### Pitfall 6: Route JS budgets
Measured on the existing `apps/web/build` (possibly stale; re-measure on a fresh build) with `initialJs` from `scripts/assert-budget.mjs`: `investor/analyze` 254,734 B gz, `agent/studio/snapshot` 214,903 B gz, `print/snapshot` 241,117 B gz. None of these three is a HARD gated route (HARD = tools/, for-*/, feedback/, trust/, extension/); the Phase 30 rule from the task brief ("lazy code absent from initial JS, max +2,048 B gz growth") is not enforced by `assert-budget` for them, so the planner must add its own measurement step: record initialJs before (Wave 0) and after for `investor/analyze`, the renter route(s) hosting `FairRentCheck` (`renter/` and the listing detail route; `renter/fair-rent` has no build page, check the actual host route names), `agent/studio/snapshot`, `print/snapshot`. Hard-gated routes (`tools/*`, trust, etc.) do not import `FmrBenchmark`, but `trust/` imports `claims.ts` (copy edit, tiny), and `trust/` is at 53.3 KB of 60 KB with 2,048 B headroom: keep the `HUD_FILE_ROW` edit to a few dozen bytes and re-run `pnpm budget:assert` (also the configured build, per lessons 2026-10-10: tracker counts). Mechanisms that keep growth small: dynamic `import('./FmrHistory.svelte')` in the click handler; history copy only inside `FmrHistory`; the snapshot `buildFmrBlock` loaded where `save()` already dynamically imports repos or inside the builder only (builder route is not print); the print route needs only the render component plus report copy (a few KB at most). `FmrBenchmark` already imports `#lib/data/index.ts` (a barrel); the two new loaders are already exported from it, so adding named imports costs only those modules, but confirm in the built chunk that `loadHistory` stays out of the initial JS of `investor/analyze` (a barrel `export *` is the failure mode; named re-exports tree-shake).
**Warning signs:** `initialJs` for `investor/analyze` grows by more than a few hundred bytes after wiring safmr; any `history` string in the initial chunk (grep `_app/immutable` for a history-only string such as "Not comparable" in the entry graph).

### Pitfall 7: Timing tests and lanes
`tooling/vitest/lanes.ts` lists spawn-heavy tests with reasons (e.g. `gen-hud-fmr.test.ts`). Any new unit test that spawns a process or measures wall-clock (none planned) must be registered there. Pure/DOM component tests need no entry. Interacting e2e specs must call `expectHydrated` from `helpers/hydration.ts` before the first interaction (the history control and Try again are interactions).

### Pitfall 8: e2e exact-URL assertions (closes IN-04)
Existing `hud-fmr.spec.ts` stubs `**/data/hud-fmr/fmr.json` with a glob that ignores query strings; D-22 requires asserting the request URL itself: `new URL(req.url()).search === ''` and pathname ends with `/data/hud-fmr/safmr.json` (the build serves under `BASE_PATH`, so compare the suffix, not an absolute path) for each of the three files, and that `safmr.json` is requested only for a ZIP whose area is not in `noSmall`, and `history.json` only after the control is pressed (count 0 before, 1 after, still 1 after a second open). Extend the STUB_FILE with a `safmr.json` stub in the same wire shape as `parseHudSafmr` (delta-encoded zips, `multi` as indexes into the ZIP list, rents delta-coded within each row: `v = (i % 5 === 0 ? 0 : prev) + step`) and a `history.json` stub (`years` ascending ending at `fiscalYear`, `rents` 5 per area-year, all-zero tuple = gap, mixed zeros invalid). Stub area `noSmall` currently `[0, 1]` (both areas have no Small Area figures): the stub must change so at least one area needs safmr. Existing tests that count exactly one `fmr.json` request and assume no other HUD request must be kept green or adapted deliberately.

### Pitfall 9: Backup/restore of snapshots
`snapshotRowSchema` runs `snapshotViolations(r, {stored: true})` on import. Add `fmr` to `SNAPSHOT_RECORD_KEYS` or every new snapshot is rejected at save and import. Add an `fmr`-specific shape check in `snapshotViolations` only if cheap (a malformed `rents` array can reach print rendering; the print renderer must tolerate a malformed `fmr` by omitting the block, never throwing; old/edited backups are untrusted input).

## Code Examples

### View-state mapping (shape, pure)
```ts
// Source: packages/core/src/markets/fmr.ts (existing API); mapping is new
function smallAreaView(a: { fmr: FmrData; safmr: SafmrData | null; safmrFailed: boolean; zip: string; column: FmrColumn }) {
	if (needsSafmr(a.fmr, a.zip) && a.safmr === null) return a.safmrFailed ? { kind: 'safmr-failed' } : { kind: 'loading-small' };
	const r = lookupSmallArea(a.fmr, a.safmr, a.zip, a.column);
	switch (r.kind) {
		case 'safmr': return { kind: 'safmr', main: r.rentDollars, metro: r.metro };
		case 'metro-fmr-only': return { kind: 'metro-fallback', ...r };
		case 'spans': return { kind: 'spans' };
		case 'not-on-file': return { kind: 'unknown' };
	}
}
```
While the Small Area file is loading, D-03 says the metro line appears first: show the metro figure from `lookupFmr` plus a small loading note for the Small Area line (reserve height to avoid layout shift; existing loading uses `min-h-28 sm:min-h-14`). If the ZIP is in `spanZips`/unknown in fmr.json, `lookupFmr` says `spans`/`unknown` without needing safmr; `needsSafmr` returns true for ZIPs not in `fmr.zips`, so such a ZIP triggers a safmr fetch (a ZIP only in safmr.json can have a Small Area figure). That is correct per data design; do not short-circuit on `lookupFmr` unknown.

### History rows to table
```ts
// historyRows(history, areaCode, fmr.fiscalYear) -> HistoryRow[]; rent === null => gap row
// <table><caption>HUD area name, area-wide figures, not this ZIP's Small Area figure</caption>
//  <thead><tr><th scope="col">Fiscal year</th>{5 bedroom headers}</tr></thead>
//  rows: <th scope="row">FY2026</th> + 5 <td>; gap: one <td colspan=5>Not comparable</td> or 5 cells reading it
```
Mark the selected bedroom column with text (for example a visually hidden "selected" suffix) plus a non-colour cue, not colour alone (WCAG 1.4.1). Narrow screens: wrap the table in a horizontally scrollable region with an accessible name (`role="region" tabindex="0" aria-label`) and test no page-level horizontal scroll at 320/375 (the spec already has `expectNoHorizontalScroll`).

The area code for history is the metro area's code: from `lookupSmallArea` result use `metro.areaCode` (kind `safmr`, may be null when no metro row) or `areaCode` (kind `metro-fmr-only`). For a `safmr` result with `metro: null` there is no area to look up; hide the history control (do not guess an area). For `spans`, `not-on-file`, `over`: no history control.

## State of the Art

| Old | Current | Impact |
|-----|---------|--------|
| Phase 26: one metro `fmr.json` line | Phase 29/30: three files, Small Area first | New view states, new e2e URL assertions |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Counting `hudFmr` as a market-data section for the "at least one section" rule is acceptable | Snapshot facts | Low; owner may want it excluded (one-line change) |
| A2 | Failed history load wording mirrors D-07 | Pitfall 3 | Low |
| A3 | The initialJs numbers come from a possibly stale `apps/web/build` | Pitfall 6 | Planner must re-measure on a fresh build before using them as baselines |
| A4 | The "+2,048 B gz max growth" rule for ungated routes is enforced by a test not found by grep (only stated in the task brief); `assert-budget` does not gate these routes | Pitfall 6 | Plan a measurement task rather than rely on an existing gate |

## Open Questions (RESOLVED)

1. **Which route hosts `FairRentCheck`?** `renter/fair-rent` has no built page; hosts are `ListingDetail` and renter pages. Planner should grep routes and measure those. Recommendation: measure every route whose build graph includes `FmrBenchmark` by diffing chunk lists.
   RESOLVED: plan 30-01 Task 1. `FairRentCheck` is hosted by `renter/listing` via `ListingDetail`; `investor/analyze` hosts the block via `AnalyzerForm.svelte`.
2. **Snapshot FMR when ZIP spans or is missing**: recommended `kind: 'spans' | 'not-on-file'` with `rents: null`, printed as the D-13 "says so, no figure" line.
   RESOLVED: plan 30-04 (kinds `spans` and `not-on-file`, rents null).
3. **Sample snapshot (`fixtures/sample-snapshot.ts`)**: needs a sample `fmr` (source 'sample', invented figures labelled as sample) or omits the key. Recommend including a sample block so the keyless Studio demo shows the feature; labelled per `SAMPLE_SENTENCE` rules.
   RESOLVED: plan 30-05 (sample `fmr` block in `sample-snapshot.ts`).

## Environment Availability

All tooling is already installed (this repo's pnpm 12 workspace; Playwright and Vitest in use). One environment gate from lessons: before long Playwright/`pnpm verify` runs, check for no WLAN 8003 events for 10 minutes (lessons 2026-11-10), run gates with plain `pnpm` not `corepack.cmd pnpm` on a machine with global pnpm 11, and cap tool calls at 7 minutes (timeout 420000). Verified present: `apps/web/build`, `build-configured`, `build-sub` directories. [VERIFIED: ls]

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 5.1.2 (node + browser projects via vitest-browser-svelte 3.1.0), Playwright 1.65.1 e2e with axe |
| Config | `apps/web/vitest.browser.config.ts`, `vitest.serial.config.ts`, `vitest.browser-serial.config.ts`, `apps/web/playwright.config.ts`; lanes in `tooling/vitest/lanes.ts` |
| Quick run | `pnpm --filter web exec vitest run <file>` (unit) / browser project for `*.browser.test.ts` |
| Full suite | `pnpm test:unit`, then `pnpm build:root && pnpm test:e2e -- hud-fmr.spec.ts`; phase gate `pnpm verify` |

### Phase Requirements to Test Map
| Req | Behavior | Type | Command / file | Exists |
|-----|----------|------|----------------|--------|
| DATA-10 | safmr main line + metro second line; fallback note; sample mode unchanged | component browser | `FmrBenchmark.browser.test.ts` (extend) | file exists |
| DATA-10 | safmr fetched only when `needsSafmr`; never for noSmall area; exact URL, empty query | e2e | `apps/web/tests/e2e/hud-fmr.spec.ts` (extend) | exists |
| DATA-11 | spans line, not-on-file line, no figure; load failure = distinct line + Try again retry works | component + e2e | same files | exists |
| DATA-11 | `lookupSmallArea` mixed fiscal-year safmr => never a figure | unit | `packages/core/src/markets/fmr.test.ts` | exists (verify) |
| DATA-12 | history control; fetch only on first open (0 before, 1 after, 1 after reopen); five rows, five columns, gap row "Not comparable", caption names area; banned-wording scan | component + e2e | new `FmrHistory.browser.test.ts`; hud-fmr.spec | Wave 0 |
| DATA-12 | no trend/forecast words in new copy | unit | `copy.test.ts` additions + `pnpm banned` | exists |
| AGT-12 | seventh section ticked by default; untick removes block; block attribution + "comparative market analysis or an appraisal" caveat; five sizes | component | `snapshot-components.test.ts`, `snapshot-report.test.ts` | exist |
| AGT-12 | old record (no `fmr`, no `hudFmr`) renders and opens; `snapshotViolations` accepts `fmr`, rejects unknown keys; `addSnapshot` round trip incl. fake-indexeddb | unit | `build-record.test.ts`, `tables`/`snapshots-repo` tests | exist |
| AGT-12 | save still succeeds when FMR files fail (route 404) and prints no figure | e2e | `snapshot-builder.spec.ts` (extend), `snapshot-print.spec.ts` | exist |
| AGT-12 | `fmr` never in AI prompt facts | unit | studio prompt tests / `boundaries.test.ts` | exist |
| all | route initial JS growth <= 2,048 B on ungated routes; hard routes still PASS | script | `node` snippet with `initialJs` before/after; `pnpm budget:assert` | Wave 0 baseline |
| all | axe at 375 and 1280, no horizontal scroll at 320 | e2e | hud-fmr.spec (existing helpers) | exists |

### Sampling Rate
- Per task commit: the touched unit/browser test file plus `pnpm banned`.
- Per wave merge: `pnpm test:unit`, `pnpm check`, `pnpm lint`, `pnpm budget:assert` (after `pnpm build:root` and `build:configured`).
- Phase gate: `pnpm verify` green (serialise build + Playwright across any parallel executors, per lessons; one executor owns `pnpm build:*`).

### Wave 0 Gaps
- [ ] Record baseline `initialJs` for the four ungated routes on a fresh build (store in the plan summary).
- [ ] Extended e2e stubs for `safmr.json` and `history.json` (wire shapes above) and a stub with at least one area outside `noSmall`.
- [ ] `FmrHistory.browser.test.ts` scaffold; a sample-snapshot with `fmr`.
- [ ] Decide `hudFmr` data-section rule (A1) before writing the toggle tests.

## Security Domain

| ASVS | Applies | Control |
|------|---------|---------|
| V5 Input validation | yes | New record key is validated by `snapshotViolations`; loaders already zod-validated; print renderer tolerates malformed `fmr` from an imported backup |
| V12/V13 Data egress | yes | Whole-file same-origin GETs only, no ZIP/area/state in URL, no precache (T-29-11, T-29-14 now covered by the exact-URL e2e) |
| V4 Access control, V2/V3 | no | No auth surface |

Threat patterns: untrusted backup JSON into print route (Tampering) -> shape-guard before render; ZIP leaking in a URL (Information disclosure) -> constant-URL loaders + exact-URL e2e; AI prompt contamination with benchmark data (Tampering/compliance) -> `fmr` excluded from prompt facts. Also update `29-SECURITY.md`'s T-29-14 caveat once the e2e lands.

## Project Constraints (from CLAUDE.md)
- Svelte 5 + SvelteKit 3, TypeScript 6, Tailwind 4, pnpm 12 workspace; imports use `#lib/...`, never `$lib`.
- Browser-only, no backend, $0; no RentCast spend for the FMR block; no third-party scripts.
- Prerender every route; no dynamic params; use `resolve()`/`asset()`.
- Legitimate data only; copy must never imply brokerage, appraisal or investment advice; Fair Housing-safe.
- Commits focused on the change, no AI mentions; no Co-Authored-By trailers in this repo (project memory), including from parallel executors.
- Light theme only; mobile widths and WCAG AA.
- GSD workflow for all edits.

## Sources

### Primary (HIGH, read this session)
- `packages/core/src/markets/fmr.ts`; `apps/web/src/lib/data/hud/{load,loadSafmr,loadHistory,sample}.ts`; `apps/web/src/lib/data/index.ts`
- `apps/web/src/lib/features/shared/fmr/{FmrBenchmark,FmrView}.svelte`, `copy.ts`
- `apps/web/src/lib/features/studio/snapshot/{SnapshotSectionToggles.svelte,SnapshotReport.svelte,SnapshotBuilder.svelte,build-record.ts,report-copy.ts}`
- `apps/web/src/lib/storage/studio/{types,tables,snapshots-repo}.ts`, `db.ts`
- `scripts/assert-budget.mjs`, `scripts/lib/banned-terms-rules.mjs`, `tooling/vitest/lanes.ts`
- `apps/web/tests/e2e/hud-fmr.spec.ts`, `apps/web/src/lib/content/trust/claims.ts`
- `.planning/phases/29-fmr-data-v2/29-VERIFICATION.md`, `tasks/lessons.md`, `30-CONTEXT.md`, `CLAUDE.md`

### Not consulted
- Phase 26 UI-SPEC/CONTEXT (archived), Phase 29 REVIEW/SECURITY full text, `.planning/research/FEATURES.md`: the planner should read 26-UI-SPEC for exact visual contract and FEATURES 4a to 4c for the "do not build" list.

## Metadata

**Confidence:** Standard stack HIGH (no new deps); architecture HIGH (existing APIs read directly); pitfalls HIGH for those verified in code, MEDIUM for budget numbers (stale build) and the routes hosting `FairRentCheck`.
**Research date:** 2026-12-25 **Valid until:** until Phase 29 data contract changes
