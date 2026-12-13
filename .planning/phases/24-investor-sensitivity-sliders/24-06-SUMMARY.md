---
phase: 24-investor-sensitivity-sliders
plan: 06
subsystem: investor-analyzer-web
tags: [sensitivity, what-if, e2e, sticky-column, budget]
requires: [24-05]
provides: [panel mounted on /investor/analyze/, sensitivity.spec.ts]
affects: [plan 07 (full E2E, owner UAT)]
tech-stack:
  added: []
  patterns: [sticky column wrapper, event-handler hooks (no effects), IndexedDB write counter via addInitScript]
key-files:
  created:
    - apps/web/tests/e2e/investor/sensitivity.spec.ts
  modified:
    - apps/web/src/lib/features/investor/analyzer/AnalyzerPage.svelte
    - apps/web/src/lib/features/investor/analyzer/ResultsPanel.svelte
    - apps/web/src/lib/features/investor/analyzer/SensitivityPanel.svelte
decisions:
  - "The scroll-into-view on open runs after tick(), because the pinned (sticky) class is removed by that render."
  - "The collapsed-row E2E asserts the pin once the column is sticky; the pre-scroll position is recorded as an annotation, not asserted (see Finding)."
metrics:
  tasks: 3
  completed: 2026-12-13
---

# Phase 24 Plan 06: Mount, sticky column and end-to-end proof Summary

The what-if panel is mounted under Results in a sticky `.results-col`, the form hooks clear levers and Undo, and 13 E2E tests prove the flow on `root` and `sub`.

## What was built

- `AnalyzerPage.svelte`: `const sens = new SensitivityState(s)`; right column is `div.min-w-0 > div.results-col.-m-1.p-1.grid.gap-6` holding `ResultsPanel` then `SensitivityPanel` (both outside `#analyzer-form`); scoped `.results-col` sticky rule (1024x800 query) moved here; `onFormInput` calls `sens.clearFor(id)` and `sens.clearUndo()` (event handler, no effect). Nothing in `draft()`, `save()`, `formToDealData`, autosave or the memo link references `sens`.
- `ResultsPanel.svelte`: `<style>` block and the `results` class removed (no other reference), comment updated; `id="results"`, `tabindex="0"` and copy unchanged.
- `sensitivity.spec.ts`: 13 tests: side by side, no writes (positive control plus main), memo and print untouched, apply and Undo, reset, form edits (own-field clear, others stay, Undo line disappears on a form edit), sample via `?sample=1`, disabled lever (all cash), empty state, axe at 1280 (collapsed, open, focused slider, Undo line) and 375 (open, five-digit and negative five-digit deals at 375 and 320), collapsed row at 1280x900.

Memo and print cannot see lever state because they read the saved Dexie deal by `?id=`, and the lever state is never written to Dexie or the form.

## Verification

- `playwright sensitivity.spec.ts --workers=2`: root 13 passed, sub 13 passed. `analyze.spec.ts` + `memo.spec.ts`: root 16 passed, sub 16 passed. `configured` project not run (it only matches `*.configured.spec.ts`).
- `pnpm check` 0 errors 0 warnings (web and extension); `pnpm lint` exit 0 (one pre-existing warning in `GenerationPanel.svelte`); `pnpm banned` and `pnpm ui:guard` pass; analyzer unit tests (`vitest run apps/web/src/lib/features/investor/analyzer --maxWorkers=2`) exit 0; `SensitivityPanel.browser.test.ts` 23/23 after the scroll fix.
- `pnpm budget:assert` green (12 gated routes within 60 KB).

## Initial JS AFTER (D-16)

Measured with `node scripts/measure-route-js.mjs apps/web/build investor/analyze/index.html` after a fresh `pnpm build:root` (and `build:configured`):

| | BEFORE (24-01) | AFTER | Difference |
|---|---|---|---|
| initial JS | 230.7 KB gz (236198 B) | 238.3 KB gz (244003 B) | +7.6 KB gz (+7805 B) |
| initial CSS | 11.9 KB gz (12226 B) | 12.0 KB gz (12279 B) | +0.1 KB gz (+53 B) |

Under the 15 KB stop line. The growth is the panel, levers, format module and state class (static imports). The slider chunk (`chunks/twFxJmuh.js`) is NOT in the route's initial closure: `investor/analyze/index.html` does not reference it, and the only reference from node 21 is `import(\`./twFxJmuh.js\`)` inside the panel's lazy loader. `scripts/assert-budget.mjs` is unchanged (route not gated; this is a measurement).

## Mutation C (E2E leak)

Positive control first: `no writes: positive control, a real form edit is observed` edits a real form field (`#other-income`) and asserts the IndexedDB write counter rises and the draft row changes; it passes, so the observer can see writes.

Mutation: added `leak = $state(null)` to `AnalyzerPageState`, put `leak: $state.snapshot(this.leak)` into `draft()`, and added `$effect(() => { s.leak = $state.snapshot(sens.effective); })` in `AnalyzerPage.svelte`, rebuilt, ran `-g "no writes"`. Observed: control passed; `no writes: dragging and typing in the panel touch nothing in IndexedDB` FAILED with `expect(received).toBe(expected)` `Expected: 4`, `Received: 5` (the write counter moved during lever interaction). Reverted both files (`git checkout -- <file>`), rebuilt, all 13 green, `git diff` shows no change in `analyzer-page.svelte.ts` or `AnalyzerPage.svelte`. No test strengthening needed.

## Collapsed row at 1280x900

Measured (1280x900, sample deal, DOM probe plus the E2E):
- Before any page scroll the row is NOT in view. The results column starts at y=430 (below the header and action row), is 852px tall, so its bottom edge, where the row is pinned, is at about y=1233 to 1279, below the 900px fold. Reachable by scrolling the page.
- After the page scrolls past about 406px the column sticks at top 24px and the pin works: the row sits at y=827 to 873, at the bottom edge of the column, and stays there on further scrolling (asserted at +700 and +400 more px).
- Opening it brings the panel top into view (asserted after the fix below).

This is a gap against the UI-SPEC owner UAT line "before any scrolling inside the results column, the row is visible at the bottom edge": scrolling the page is needed first. The spec's sticky mitigation only pins within the column, not within the viewport. Not changed here; flagged for the owner UAT in plan 07.

## Deviations from Plan

1. [Rule 1 - Bug] `SensitivityPanel.svelte` (plan 05 code): `scrollIntoView({ block: 'nearest' })` ran in `ontoggle` before the render that removes the pinned sticky class, so opening the panel at 1280x900 left its top at y=1052 (off screen). Now `void tick().then(() => section?.scrollIntoView(...))`. Found by the collapsed-row E2E; browser tests still 23/23. Commit 2d9609dc.
2. Collapsed-row E2E asserts the pin after scrolling the page (see Finding above), with the pre-scroll y recorded as a test annotation. `page.mouse.wheel` did not scroll in this run, so it uses `window.scrollBy`.
3. The "side by side" and "apply" tests compare against figures the page displays (what-if cell text, `$230` for +3% rent) rather than $244: percent-based expense lines move with rent.
4. The "memo and print untouched" test asserts the memo figure under print media on the memo page (the analyzer has no print path).

UI-SPEC differences: only the pre-scroll collapsed-row visibility above.

## Known Stubs

None.

## Threat Flags

None. T-24-16/18 covered by the zero-write test plus mutation C; T-24-17 by the apply and Undo round trip; T-24-19 by analyze and memo reruns.

## Not verified

Visual look, contrast and the 44px hit areas by eye; real-device touch drag; 200% zoom and the text-spacing re-run of the panel; the `configured` project; the full E2E suite (plan 07); `requirements.mark-complete` deliberately not run.

## Self-Check: PASSED

`sensitivity.spec.ts` exists; commits 45344ddb, 2d9609dc, 8a3882bd present.
