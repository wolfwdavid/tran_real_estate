---
phase: 24-investor-sensitivity-sliders
plan: 05
subsystem: investor-analyzer-web
tags: [sensitivity, what-if, panel, lazy-import, accessibility]
requires: [24-04]
provides: [SensitivityPanel, loadSlider]
affects: [analyze page mounting (plan 06)]
tech-stack:
  added: []
  patterns: [single dynamic import behind a countable module, plain-let once-only guard, counter-tracked debounced announce]
key-files:
  created:
    - apps/web/src/lib/features/investor/analyzer/load-slider.ts
    - apps/web/src/lib/features/investor/analyzer/SensitivityPanel.svelte
    - apps/web/src/lib/features/investor/analyzer/testing/SensitivityPanelHarness.svelte
    - apps/web/src/lib/features/investor/analyzer/SensitivityPanel.browser.test.ts
  modified: []
decisions:
  - "The settle announcement tracks only a counter; the message is built inside the timer, so a later form edit or lever return never re-announces."
  - "Undo's announcement lists restored values read from state.baseline after undo(), since SensitivityState does not expose the previous strings."
metrics:
  tasks: 2
  completed: 2026-12-13
---

# Phase 24 Plan 05: Sensitivity panel Summary

The collapsed what-if panel: disclosure row, lazy once-only slider load, three levers, saved vs what-if table with worded differences, guarded Apply and Reset, inline Undo, four break-evens. Not mounted yet (plan 06).

## What was built

- `load-slider.ts`: `loadSlider()`, the only dynamic import of the slider chunk.
- `SensitivityPanel.svelte` (props `state`, `saved`): `<section data-sensitivity>` with `<details>`; open state from `ontoggle` (not stored); first open calls `loadSlider()` behind a plain `let loadRequested`, `.catch` sets `sliderFailed` and announces; on open `scrollIntoView({ block: 'nearest' })`; scoped rule pins the collapsed section (`position: sticky; bottom: 0`) inside the 1024x800 media query; empty state; failure line; table; note; Apply and Reset (aria-disabled plus the standard class string, press guard in the handlers); `SensitivityUndo`; break-even block with the DSCR note only when both rent readouts hold a plain value and no reason. No aria-live or role=status anywhere; no Dexie, form-element or agent import.
- Harness and 23 browser tests (real Chromium).

## Verification

- `vitest run --config vitest.browser.config.ts SensitivityPanel.browser.test.ts` (from apps/web): 23 pass.
- `pnpm check` 0 errors 0 warnings; `pnpm banned`, `pnpm ui:guard` pass; `pnpm lint` exit 0 (one pre-existing warning in `GenerationPanel.svelte`); eslint and prettier on the analyzer directory clean.
- Acceptance greps: slider import string only in `load-slider.ts` (1), 0 in panel and lever; 0 aria-live/role=status; 0 "smooth"; `loadRequested` 3 lines after revert.

## Mutation 4 (once-only import)

Removed the two lines `if (loadRequested) return; loadRequested = true;` from `ontoggle` and ran the panel browser file. Observed: 1 failed, 22 passed. Failing test: `SensitivityPanel in a browser > slider import is attempted once across toggles`, message `AssertionError: expected "vi.fn()" to be called 1 times, but got 2 times`. Reverted; the file re-ran 23/23 green; `git diff` shows only the pre-existing `.planning/config.json` change. No strengthening of the test was needed.

(Note: the AffordabilityResult guard has no equivalent test; that file is outside this plan and was not touched.)

## Deviations from Plan

1. [Test] Playwright refuses to click an `aria-disabled` button, so the "inactive buttons" test presses them with the DOM `click()` (what a tap or Enter does) and checks nothing happens and `announcementSequence()` is unchanged.
2. [Scope] The plan's reason list is built from the Results panel's REASON copy, copied locally into the panel (the ResultsPanel map is not exported and that file is not to be edited). Masked metrics show "Needs {field}" via `state.page.parsed.masked` and `fieldName`.
3. Undo announcement: values come from `state.baseline` after `undo()`. If a later edit left one field unrestored it would still be listed; the Undo line is cleared on form edits by plan 06, so this is not reachable once mounted.
4. Slider load is requested on first open even when the panel shows the empty state (simplest; one chunk fetch).

UI-SPEC differences in markup: none known. Not verifiable here because component tests load no CSS: the pinned collapsed row, the 295px width check (it only catches content that cannot shrink; real layout is proven by plan 07 E2E), contrast, and the 44px hit areas.

## Known Stubs

None.

## Threat Flags

None. T-24-12 (Apply uses `SensitivityState.apply()`), T-24-13 (once-only guard, catch, failure line, rejecting-import test with an unhandledrejection listener), T-24-15 (copy from the format module and UI-SPEC; `pnpm banned` passes).

## Not verified

Visual layout at 320/375/1280px, the sticky pin and scroll-into-view in a real column, debounce timing of the settle announcement (not asserted in a test), and integration with the page (plan 06).

## Self-Check: PASSED

Four files exist; commits 0c932483 and 525bfbe5 present.
