---
phase: 30
fixed_at: 2026-12-25T22:45:00
review_path: .planning/phases/30-fmr-consumers/30-REVIEW.md
iteration: 1
findings_in_scope: 6
fixed: 6
skipped: 0
status: all_fixed
---

# Phase 30: Code Review Fix Report

**Fixed at:** 2026-12-25
**Source review:** `.planning/phases/30-fmr-consumers/30-REVIEW.md`
**Iteration:** 1

**Summary:**
- Findings in scope: 6 (WR-01 to WR-05, IN-01). IN-04 was closed as part of WR-03.
- Fixed: 6
- Skipped: 0
- Not in scope, left as they are: IN-02, IN-03, IN-05, IN-06, IN-07, IN-08.

Nothing was built and no Playwright spec was run. The e2e spec changed for WR-04 is unproven
until the full gate runs.

## Fixed Issues

### WR-01: A failed lazy chunk import blocks the snapshot save

**Status:** fixed
**Commit:** f1b440ee
**Files modified:** `apps/web/src/lib/features/studio/snapshot/build-record.ts`,
`SnapshotBuilder.svelte`, `build-record.test.ts`
**Applied fix:** new pure `fmrForSave(args, build)` in `build-record.ts`. It awaits the lazy
builder and, if that rejects (the `fmr-block.ts` or data port chunk cannot load), returns an
`unavailable` block built without the missing chunk (fiscal year from `federalFiscalYear`,
source `sample` or `hud`). The builder's `fmrBlock` is passed in as `build`; both imports stay
dynamic.
**Test added:** `build-record.test.ts` "fmrForSave" (3 tests): pass-through, a rejected import
gives an `unavailable` block that passes `snapshotViolations`, and the sample source is kept.

### WR-02: The network wait in `save()` can pair one ZIP's HUD block with another ZIP's record

**Status:** fixed: requires human verification (state handling)
**Commit:** 71f76ea4
**Files modified:** `apps/web/src/lib/features/studio/snapshot/build-record.ts`,
`SnapshotBuilder.svelte`, `build-record.test.ts`
**Applied fix:** new `buildRecordForSave(inputs, deps)` in `build-record.ts`. `save()` passes
the ZIP, statistics, listings summary, section list, statements, profile and the draft id as
arguments, all read before the first wait; the function copies the section list on entry and
builds the HUD block, the notes and the record only from that copy. `save()` no longer reads
`loaded`, `include` or `listingsIncluded` after an await. `narrative()` now takes the draft id as
an argument instead of reading `artifactId` after the wait.
**Test added:** `build-record.test.ts` "buildRecordForSave" (5 tests), using a HUD download the
test finishes by hand: the block is requested for the ZIP being saved; sections, ZIP and
listings changed during the wait do not reach the record; an unticked HUD row loads nothing and
stores no block; notes are read only when ticked; a failed chunk still gives a record.
**To verify by hand:** the builder has no component test, so these tests prove the extracted
function, not the three call-site reads in `save()`. Check the call in `SnapshotBuilder.svelte`
(one object literal, no await before it). Behaviour kept on purpose: a save that was started
still completes and opens the print view if the ZIP is cleared during the wait.

### WR-03: `fmrViolations` and `fmrPrinted` accept blocks the builder can never produce

**Status:** fixed: requires human verification (validation logic)
**Commit:** 25654d77
**Files modified:** `apps/web/src/lib/storage/studio/types.ts`, `tables.ts`,
`apps/web/src/lib/features/studio/snapshot/report-copy.ts`, `snapshot-components.test.ts`,
`snapshot-report.test.ts`, `apps/web/src/lib/storage/studio/studio-storage.test.ts`
**Applied fix:** one pure `fmrViolations` now lives in `storage/studio/types.ts` (no Dexie, no
data-layer or feature import). `tables.ts` re-exports it and `fmrPrinted` calls it, so the two
copies and the drift test are gone (closes IN-04). New rules: rents are five positive integers;
`safmr` must have rents (its metro stays optional, as the builder emits); `metro` must have a
metro and no rents; `spans`, `not-on-file` and `unavailable` carry neither.
**Behaviour change to note:** `fmrPrinted` used to accept `rents: undefined`; it is now refused,
like storage always did. The builder always writes `rents: null`.
**Test added:** `snapshot-components.test.ts` "fmrPrinted prints only a block the storage guard
accepts": 6 accepted shapes (every kind the builder emits) and 19 refused shapes, including the
three from the review, plus a check that a refused block adds no HUD line to the data sources
sentence. `studio-storage.test.ts` gains 5 rejected shapes that must also fail
`snapshotViolations` and `addSnapshot`. One existing test in `snapshot-report.test.ts` built a
`safmr` block with no rents; its fixture now carries the figures each kind really has.
Existing `fmr-block.test.ts` and `build-record.test.ts` still pass, so builder output is accepted.

### WR-04: History panel is empty, with an unhandled rejection, when the lazy component fails to load

**Status:** fixed
**Commit:** bb22a6ec
**Files modified:** `apps/web/src/lib/features/shared/fmr/FmrBenchmark.svelte`, `FmrView.svelte`,
`FmrHistory.svelte`, `FmrBenchmark.browser.test.ts`, `FmrHistory.browser.test.ts`,
`apps/web/tests/e2e/hud-fmr.spec.ts`
**Applied fix:** `toggleHistory` catches a rejected import and sets `historyOpen = false`, so the
button returns to "Show past years" and the next press tries again. The import is an injectable
prop (`loadHistoryView`, default `() => import('./FmrHistory.svelte')`, still dynamic) so the
failure can be tested. The wrapper `<div id="fmr-history" hidden>` moved into `FmrView`, next to
the button whose `aria-controls` names it, so it exists whenever the control does. The `id` was
removed from the root of `FmrHistory.svelte` (retry focus uses `bind:this`).
**Test added:** `FmrBenchmark.browser.test.ts` "a history chunk that cannot load closes the
control again; the next press retries". Mutation-checked: with the reset removed the test fails.
The "control closed" test now asserts the `aria-controls` target exists, hidden and empty,
before the first press.
**E2E spec touched:** `apps/web/tests/e2e/hud-fmr.spec.ts`. `historyPanel` (`#fmr-history`) is
now the wrapper; a new `historyState` locator reads `data-fmr-history-state` inside it (4
assertions changed). Side effect: the "no gap note" assertion on the Small Area history test now
looks inside an element that can contain the note (it was vacuous before). Not run.
**Not done:** no message is shown or announced when the chunk fails; on a slow connection the
open panel is still empty until the chunk arrives.

### WR-05: Trust page statement about when the HUD files load is incomplete

**Status:** fixed
**Commit:** acc1e500
**Files modified:** `apps/web/src/lib/content/trust/claims.ts`, `scripts/trust-claims.test.ts`
**Applied fix:** `HUD_FILE_ROW.when` now reads: "fmr.json loads when you enter a ZIP code on a
tool that shows the HUD benchmark line, or when you save a Market Snapshot with the HUD Fair
Market Rent section ticked. safmr.json loads right after it in both cases, unless fmr.json shows
that HUD publishes no ZIP-level figures for that ZIP's area. history.json loads only when you
open past years." This matches `needsSafmr`: the file loads for every ZIP except one that
`fmr.json` places in an area with no ZIP-level figures.
**Test added:** `scripts/trust-claims.test.ts` "the HUD file row names every action that loads a
file" pins the two `fmr.json` triggers, the `safmr.json` rule and the `history.json` rule.
`pnpm banned` passes. The row grew by about 190 characters; the 60 KB `trust/` gate needs a
build and was not measured here.

### IN-01: Inline `min-height: 2.75rem` on the history button

**Status:** fixed
**Commit:** e73f7947
**Files modified:** `apps/web/src/lib/features/shared/fmr/FmrView.svelte`,
`FmrBenchmark.browser.test.ts`, `FmrHistory.browser.test.ts`,
`apps/web/src/lib/features/investor/analyzer/AnalyzerForm.fmr.browser.test.ts`,
`apps/web/src/lib/features/renter/fair-rent/FairRentCheck.browser.test.ts`
**Applied fix:** the inline style is removed and the four browser test files import
`app.css`, as `primitives.browser.test.ts` does. Without the import, 7 axe `target-size`
assertions fail across three of those files (measured); with it all 80 tests pass, and no other
assertion needed a change. The two host test files were added because they render the same
button and run axe.

## Verification run

| Check | Result |
|-------|--------|
| `pnpm check` | 0 errors, 0 warnings |
| `pnpm banned` | passed (513 files) |
| `pnpm ui:guard` | passed (82 files) |
| `eslint` and `prettier --check` on the 19 touched files | clean |
| `scripts/trust-claims.test.ts`, `scripts/test-lanes.test.ts` | 54 passed, 0 failed |
| Node: `features/shared/fmr`, `features/studio`, `storage/studio` | 466 passed, 0 failed (19 files) |
| Boundaries (`vitest.serial.config.ts`) | 7 passed, 0 failed |
| Browser: `features/shared/fmr`, `AnalyzerForm.fmr`, `FairRentCheck` | 80 passed, 0 failed (4 files) |

Not run: builds, bundle budgets, Playwright, `pnpm verify`.

---

_Fixed: 2026-12-25_
_Fixer: gsd-code-fixer_
_Iteration: 1_
