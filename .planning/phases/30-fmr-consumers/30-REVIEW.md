---
phase: 30
status: issues_found
critical: 0
warning: 5
info: 8
depth: standard
reviewed: 2026-12-25
diff_base: 1f997561
files_reviewed: 18
files_reviewed_list:
  - apps/web/src/lib/data/index.ts
  - apps/web/src/lib/content/trust/claims.ts
  - apps/web/src/lib/features/shared/fmr/FmrBenchmark.svelte
  - apps/web/src/lib/features/shared/fmr/FmrHistory.svelte
  - apps/web/src/lib/features/shared/fmr/FmrView.svelte
  - apps/web/src/lib/features/shared/fmr/copy.ts
  - apps/web/src/lib/features/shared/fmr/history-copy.ts
  - apps/web/src/lib/features/shared/fmr/smallArea.ts
  - apps/web/src/lib/features/studio/fixtures/sample-snapshot.ts
  - apps/web/src/lib/features/studio/snapshot/SnapshotBuilder.svelte
  - apps/web/src/lib/features/studio/snapshot/SnapshotFmrBlock.svelte
  - apps/web/src/lib/features/studio/snapshot/SnapshotReport.svelte
  - apps/web/src/lib/features/studio/snapshot/SnapshotSectionToggles.svelte
  - apps/web/src/lib/features/studio/snapshot/build-record.ts
  - apps/web/src/lib/features/studio/snapshot/fmr-block.ts
  - apps/web/src/lib/features/studio/snapshot/report-copy.ts
  - apps/web/src/lib/storage/studio/tables.ts
  - apps/web/src/lib/storage/studio/types.ts
findings:
  critical: 0
  warning: 5
  info: 8
  total: 13
---

# Phase 30: Code Review Report

**Reviewed:** 2026-12-25
**Depth:** standard
**Files Reviewed:** 18 source files (diff `1f997561..HEAD`, `.planning` excluded)
**Status:** issues_found

## Summary

Reviewed by reading the 18 non-test source files, plus the code they call
(`data/hud/loadSafmr.ts`, `loadHistory.ts`, `load.ts`, `packages/core/src/markets/fmr.ts`,
`snapshots-repo.ts`, `save-gate.ts`, the announcer, the CSP policy). Nothing was run: no tests,
builds or e2e. The 20 test files in the diff were not reviewed.

No Critical finding. The core design holds up:

- **Races in `FmrBenchmark`:** a stale result cannot be applied to a new ZIP. All three files are
  whole-file data and the view derives from the current plan plus held data. A ZIP or bedroom
  change while `safmr.json` is in flight is safe (the non-reactive `inflight` flag blocks a second
  request; the effect re-runs when `safmr` is set). Retry cannot be pressed while loading, because
  the button is unmounted in `small-loading`. `safmr-failed` never shows the metro figure.
- **Lazy wrappers:** no non-test caller passes arguments or depends on rejection. The inner memo
  still clears on failure, so a later call retries the fetch.
- **Builder versus guard:** every block `buildFmrBlock` can emit passes `fmrViolations`. The block
  is rebuilt key by key and deep-frozen with the record. A failed `fmr.json` or `safmr.json` gives
  `unavailable`, never a metro figure in place of the ZIP figure.
- **Old records and drafts:** a record with no `fmr` and six section keys validates and renders
  with no block. A draft without `hudFmr` restores unticked.
- **Privacy:** fixed same-origin URLs through `asset()`, no ZIP, area or state in any request. The
  report block imports no data layer, and `fmr` is not read on any prompt path.
- **Copy:** no judgment, comparison, trend or forecast wording found. The "professional valuation"
  substitution matches the existing `SHORT_LABEL`.

The five Warnings are: two holes in the save path (a chunk failure blocks the save; the new
network wait lets one ZIP's HUD block land in another ZIP's record), a storage guard that is looser
than the builder, an empty history panel when the lazy chunk fails, and a trust-page sentence that
is no longer complete.

## Narrative Findings (AI reviewer)

## Warnings

### WR-01: A failed lazy chunk import blocks the snapshot save

**File:** `apps/web/src/lib/features/studio/snapshot/SnapshotBuilder.svelte:335-344, 380`
**Issue:** `buildFmrForSave` catches loader failures, but `fmrBlock()` awaits
`import('./fmr-block.ts')` and `import('#lib/data/index.ts')` outside that try. `fmr-block.ts` is a
new chunk first requested at save time. If it cannot load, `fmrBlock` rejects, the outer `catch` in
`save()` sets `saveFailed = true` and nothing is saved.
**Scenario:** the builder tab stays open across a deploy (old hashed chunk now 404s) or the
connection drops after the page loaded. The agent presses Save with the HUD row ticked: "save
failed". With the row unticked the same save can succeed if the repo chunk is already loaded. This
breaks the phase rule that the snapshot must still save when the HUD data cannot be had.
**Fix:**
```ts
const fmr = include.sections.includes('hudFmr')
	? await fmrBlock(zipAtSave, now).catch(
			(): SnapshotFmr => ({
				fiscalYear: federalFiscalYear(now),
				zip: zipAtSave.zip,
				source: zipAtSave.source === 'sample' ? 'sample' : 'hud',
				kind: 'unavailable',
				rents: null,
				metro: null
			})
		)
	: null;
```
(or `.catch(() => null)` to leave the block out, which CONTEXT also allows).

### WR-02: The network wait in `save()` can pair one ZIP's HUD block with another ZIP's record

**File:** `apps/web/src/lib/features/studio/snapshot/SnapshotBuilder.svelte:380-394`
**Issue:** `await fmrBlock(loaded, now)` is a network-scale wait (first save downloads `fmr.json`
355 KB and `safmr.json` 858 KB uncompressed, with no timeout). `saving` only changes the button
label (line 534); steps 1 and 2 stay interactive. After the wait, `loaded.zip`, `loaded.stats`,
`include.sections` and `listingsIncluded` are read again from live state.
**Scenario A:** Save with ZIP A, then during the download press "Choose a different ZIP" and load
ZIP B. The record is built from B's stats with the block computed for A, so B's report prints
"Small Area, ZIP A" figures. The `onZipCleared` comment says a save can never pair one ZIP's
numbers with another's label; this now can.
**Scenario B:** clear the ZIP and load nothing: `loaded` is null, `loaded.zip` throws, and the user
sees "save failed" for a save they abandoned.
**Scenario C:** untick the HUD row during the wait: the record stores an `fmr` block while
`sections` has no `hudFmr` (hidden, but stored and exported).
**Fix:** read everything before the first await and build only from those locals:
```ts
const zipAtSave = loaded;
const sections = [...include.sections];
const listingsAtSave = listingsIncluded;
const fmr = sections.includes('hudFmr') ? await fmrBlock(zipAtSave, now) : null;
// buildSnapshotRecord({ zip: zipAtSave.zip, stats: zipAtSave.stats, ..., options: { ..., sections }, fmr })
```
The older `await narrative(...)` inside the argument list has the same shape with a much shorter
window; the same locals close it.

### WR-03: `fmrViolations` and `fmrPrinted` accept blocks the builder can never produce

**File:** `apps/web/src/lib/storage/studio/tables.ts:114-135`,
`apps/web/src/lib/features/studio/snapshot/report-copy.ts:54-76, 132-134`,
`apps/web/src/lib/features/studio/snapshot/SnapshotFmrBlock.svelte:43-49, 104-109`
**Issue:** the guards check each field alone, never the kind against its payload, and
`isRentList` accepts any integer. Read from the code, all of these pass both guards:
- `{ kind: 'safmr', rents: null, metro: null }` and `{ kind: 'metro', metro: null }`. `hudFmrRows`
  returns no rows, so the block prints "HUD Fair Market Rent figures could not be loaded when this
  snapshot was made." followed by the caveat and the HUD attribution (kind is not `unavailable`),
  and `dataSourcesSentence` adds "HUD Fair Market Rents, FY…" for figures that are not there.
- `{ kind: 'safmr', rents: [0, -5, 1, 1, 1] }`. The table prints `$0` and `-$5` under a HUD source
  line.
- `{ kind: 'spans' | 'unavailable', rents: [...], metro: {...} }`. Figures are stored in a block
  that claims to have none.

Saved snapshots are read back unchecked (`getSnapshot`), and backup import validates with
`snapshotRowSchema`, which uses this guard. So an edited or damaged backup reaches the printed
report this way.
**Fix:** make the guard as strict as the builder, in both places (or in one, see IN-04):
```ts
const isRentList = (r: unknown): boolean =>
	Array.isArray(r) && r.length === 5 && r.every((n) => Number.isInteger(n) && n > 0);
// after the field checks:
const figure = f.kind === 'safmr' || f.kind === 'metro';
if ((f.kind === 'safmr') !== (f.rents !== null)) out.push('fmr.rents:kind-mismatch');
if (f.kind === 'metro' && m === null) out.push('fmr.metro:missing');
if (!figure && m !== null) out.push('fmr.metro:kind-mismatch');
```
Add the three cases above to the drift test in `snapshot-components.test.ts`.

### WR-04: History panel is empty, with an unhandled rejection, when the lazy component fails to load

**File:** `apps/web/src/lib/features/shared/fmr/FmrBenchmark.svelte:139-143, 214-227`,
`apps/web/src/lib/features/shared/fmr/FmrView.svelte:272-273`,
`apps/web/src/lib/features/shared/fmr/FmrHistory.svelte:83`
**Issue:** `toggleHistory` sets `historyOpen = true` and then awaits
`import('./FmrHistory.svelte')` with no catch. The loading line, the failed line, the retry button
and the element with `id="fmr-history"` all live inside the component being imported.
**Scenario:** offline, or a stale tab after a deploy, press "Show past years". The import rejects
as an unhandled promise rejection. The button reads "Hide past years" with `aria-expanded="true"`,
the panel is an empty div, nothing is announced, and `aria-controls="fmr-history"` names an element
that does not exist. The same empty state shows on a slow connection until the chunk arrives. The
data-file failure is handled well; the code-chunk failure, which the Small Area wrappers in
`data/index.ts` do handle, is not.
**Fix:** put the id on the wrapper that always exists and keep the open state truthful:
```svelte
<div id="fmr-history" hidden={!historyOpen}> ... </div>
```
```ts
async function toggleHistory() {
	historyOpen = !historyOpen;
	if (!historyOpen || HistoryComp) return;
	try {
		HistoryComp = (await import('./FmrHistory.svelte')).default;
	} catch {
		historyOpen = false; // the next press tries again
	}
}
```
Then drop the `id` from the root of `FmrHistory.svelte` (the retry focus target uses
`bind:this`, not the id).

### WR-05: Trust page statement about when the HUD files load is incomplete

**File:** `apps/web/src/lib/content/trust/claims.ts:119-125`
**Issue:** `when` says `fmr.json` loads "when you enter a ZIP code on a tool that shows the HUD
benchmark line" and `safmr.json` loads "when that ZIP's area publishes ZIP-level figures". After
this phase two more cases are true:
1. Saving a Market Snapshot with the HUD row ticked loads `fmr.json` and usually `safmr.json`
   (`SnapshotBuilder.svelte:335-344`). No benchmark line is on screen.
2. `needsSafmr` returns true for any ZIP missing from `fmr.json` (`fmr.ts:199-202`), so
   `safmr.json` also loads for spanning and not-on-file ZIPs, whose area does not publish ZIP-level
   figures.

A reader who follows the page's own "Filter the Network tab" advice in the Studio sees requests the
page does not describe. Nothing private is sent, so this is an accuracy issue on a page whose
claims are pinned by tests.
**Fix:** for example: "fmr.json loads when a tool shows the HUD benchmark line for a ZIP code, or
when you save a Market Snapshot with the HUD section ticked. safmr.json loads with it unless HUD
publishes no ZIP-level figures for that ZIP's area. history.json loads only when you open past
years." Update the pin in `scripts/trust-claims.test.ts`.

## Info

### IN-01: Inline `min-height: 2.75rem` on the history button is production code written for the test setup

**File:** `apps/web/src/lib/features/shared/fmr/FmrView.svelte:275`
**Issue:** harmless at runtime: same value as `min-h-11`, and the CSP allows it
(`csp-policy.js:27`, `style-src-attr 'unsafe-inline'`). But it is a second source of truth for the
hit area, added only because the component tests render without the stylesheet, and the
neighbouring `<summary>` with the same class has no such prop. Acceptable as a stopgap, not as the
end state.
**Fix:** load the real stylesheet in the tests, as `components/ui/primitives.browser.test.ts:2`
already does (`import '../../../app.css';`; `vitest.browser.config.ts` already runs the Tailwind
plugin). Add that import to `FmrBenchmark.browser.test.ts` and `FmrHistory.browser.test.ts`, delete
the inline style, and axe `target-size` then measures the real 44px control.

### IN-02: History panel can announce while it is closed

**File:** `apps/web/src/lib/features/shared/fmr/FmrHistory.svelte:68-74`,
`FmrBenchmark.svelte:216-225`
**Issue:** the component stays mounted but hidden after the first open, and its announce effect
does not know it is hidden.
**Scenario:** open past years for ZIP A, then enter ZIP B in an area that `historyRows` has no rows
for. The reset effect closes the panel, the hidden component goes from `table` to `empty`, and the
screen reader hears "No past years on file for this area." for a panel the user did not open. Same
for a load that fails after the user closed the panel.
**Fix:** pass an `open` prop and announce only when `open` is true, or render the component with
`{#if historyOpen}` (the loader memo already prevents a refetch on reopen).

### IN-03: Table markup duplicated between `SnapshotReport` and `SnapshotFmrBlock`, with a visible difference

**File:** `apps/web/src/lib/features/studio/snapshot/SnapshotFmrBlock.svelte:71-96`,
`SnapshotReport.svelte:251-283`
**Issue:** about 25 lines of table markup are copied. The copy drops `class="snap-thead"`, so the
HUD table is the only report table without the brand header fill (30-05 summary, deviation 2).
`hudFmrRows` and `FMR_COLUMNS` are exported from the block but used only inside it.
**Fix:** let `SnapshotFmrBlock` take the parent's snippet
(`table: Snippet<[string, string[], { label: string; cells: string[] }[]]>`) and call
`{@render table(caption, ['', ...FMR_COLUMNS], rows)}` inside its scroll region. That removes the
copy and the header difference, and keeps the block free of the data layer.

### IN-04: The `fmr` shape guard exists twice

**File:** `apps/web/src/lib/storage/studio/tables.ts:111-135`,
`apps/web/src/lib/features/studio/snapshot/report-copy.ts:50-76`
**Issue:** `FMR_KEYS`, `FMR_KINDS` and the rent-list check are written twice and held together by a
drift test. They already differ: `fmrPrinted` accepts `rents: undefined` (line 69) and
`fmrViolations` rejects it (line 125). The drift test has no such case.
**Fix:** move one pure `fmrViolations` into `storage/studio/types.ts` (no Dexie import, already
imported by `report-copy.ts`), import it from both places, and delete the drift test. Do this
together with WR-03.

### IN-05: A fiscal-year mismatch between the two files reads as "not on file"

**File:** `apps/web/src/lib/features/shared/fmr/smallArea.ts:62-85`,
`apps/web/src/lib/features/studio/snapshot/fmr-block.ts:63`
**Issue:** by contract (D-21) `lookupSmallArea` treats a `safmr.json` from another fiscal year as
missing and returns `not-on-file`. In the live block every ZIP that needs the file then reads "No
HUD Fair Market Rent on file", with no retry. In the builder that sentence is frozen into the
saved report. This can only happen around the yearly data refresh (one file from cache or an
in-page memo, the other fresh), and it is a file problem, not a fact about the ZIP.
**Fix:** in `buildFmrForSave`, treat `safmr && safmr.fiscalYear !== fmr.fiscalYear` as a failed load
(`safmr = null`, `safmrFailed = true`) so the frozen block says `unavailable`. Optionally do the
same in `FmrBenchmark` so the live block shows the failed line with Try again.

### IN-06: A failed Small Area load is sticky across ZIP changes; a failed `fmr.json` is not

**File:** `apps/web/src/lib/features/shared/fmr/FmrBenchmark.svelte:83-101`
**Issue:** `safmrFailed` is cleared only by Try again. After one failure, every later ZIP that
needs the file opens straight on "could not be loaded" with no new attempt, while a failed
`fmr.json` is retried on the next plan change (comment on line 74). Not wrong, only inconsistent.
Related and older than this phase: a failed `fmr.json` still shows the "not on file" line (lines
150-153), which is the wording D-07 forbids for a failed Small Area download; the builder freezes
the same failure as `unavailable`.
**Fix:** reset `safmrFailed` when `plan.zip` changes, if one new attempt per ZIP is wanted.
Consider a later change that gives a failed `fmr.json` the same failed line and retry.

### IN-07: Small dead code and redundant checks

**File:** `apps/web/src/lib/features/studio/snapshot/fmr-block.ts:28-32, 39-50`,
`SnapshotReport.svelte:182`, `FmrBenchmark.svelte:113, 120, 200-210`
**Issue:**
- `none()` has a third `fiscalYear` parameter that no caller passes.
- In `sampleBlock`, `first.kind === 'area' ? first.areaName : ''` and
  `r.kind === 'area' ? r.rentDollars : 0` are unreachable after the `rows.some` return (they exist
  only for type narrowing), and the `'unavailable'` arm of line 40 means "columns disagree", which
  the fixture cannot produce.
- `{#if on.has('hudFmr') && fmr}` repeats a check `fmrPrinted` already makes.
- `plan.column as FmrColumn` is a no-op cast (twice).
- The trailing `lookupFmr` branch in `view` now runs only for sample data but still reads as the
  general path.

**Fix:** drop the parameter and the redundant check and casts. In `sampleBlock`, narrow once
(`const areas = rows.filter((r) => r.kind === 'area')` and compare lengths) to remove the two
fallback values.

### IN-08: Duplicated strings with no single source

**File:** `apps/web/src/lib/features/studio/snapshot/report-copy.ts:28, 37-38`,
`SnapshotFmrBlock.svelte:19`, `apps/web/src/lib/features/shared/fmr/history-copy.ts:11-17`
**Issue:** `SNAPSHOT_FMR_FALLBACK` repeats `FMR_FALLBACK_NOTE` (the spec says "same text" but
nothing ties them), `fy()` repeats `fyLabel`, and the five column names exist as both
`FMR_COLUMNS` and `FMR_HISTORY_COLUMNS`. The history copy is split out for bundle reasons, which is
a fair cause for that one copy.
**Fix:** `export const SNAPSHOT_FMR_FALLBACK = FMR_FALLBACK_NOTE` and reuse `fyLabel` from
`shared/fmr/copy.ts` (a strings-only module), or add a one-line equality test.

## Notes on the requested focus areas

1. **Races:** no stale-ZIP defect found; see Summary. Issues found are WR-04 and IN-06.
2. **Lazy wrappers:** sound. Not checked: whether the browser retries a dynamic `import()` that
   failed once. If it does not, Try again after a failed chunk load (as opposed to a failed file
   load) cannot succeed until a reload.
3. **Save path:** WR-01, WR-02, WR-03, IN-05. A failed `fmr.json` or `safmr.json` does not block the
   save and never yields a mixed figure.
4. **Old records and drafts:** correct. Note that the builder autosaves its choices on every visit,
   so every returning user has a draft without `hudFmr` and gets the row unticked. "Ticked by
   default" (D-12) therefore applies only to first-time users. The UI-SPEC chose this on purpose.
5. **Accessibility:** retry focus handling is correct in both places (focus moves to a
   `tabindex="-1"` target before the button unmounts; the history region becomes `tabindex="0"`
   with a role and name only when it is a table). Issues: WR-04 (`aria-controls` target), IN-01,
   IN-02. In `SnapshotFmrBlock` the region's `aria-label` equals the table caption, so a screen
   reader hears the caption twice; accepted, it matches `ListingsSummaryTable`.
6. **Copy:** clean.
7. **Privacy:** clean in code; WR-05 is the disclosure gap.
8. **Dead code and duplication:** IN-03, IN-04, IN-07, IN-08.

---

_Reviewed: 2026-12-25_
_Reviewer: gsd-code-reviewer_
_Depth: standard_
