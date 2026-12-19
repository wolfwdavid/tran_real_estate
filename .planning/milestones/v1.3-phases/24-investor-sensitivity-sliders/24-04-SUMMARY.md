---
phase: 24-investor-sensitivity-sliders
plan: 04
subsystem: investor-analyzer-web
tags: [sensitivity, what-if, lever, copy, accessibility]
requires: [24-03]
provides: [sensitivity-format, SensitivityLever, SensitivityUndo]
affects: [sensitivity panel (plans 05-06)]
tech-stack:
  added: []
  patterns: [single-module copy, slider as component prop, commit on blur or Enter via local text state]
key-files:
  created:
    - apps/web/src/lib/features/investor/analyzer/sensitivity-format.ts
    - apps/web/src/lib/features/investor/analyzer/sensitivity-format.test.ts
    - apps/web/src/lib/features/investor/analyzer/SensitivityUndo.svelte
    - apps/web/src/lib/features/investor/analyzer/SensitivityLever.svelte
    - apps/web/src/lib/features/investor/analyzer/testing/SensitivityLeverHarness.svelte
    - apps/web/src/lib/features/investor/analyzer/SensitivityLever.browser.test.ts
  modified: []
decisions:
  - "diffText/diffSrText take a metric id equal to the DealAnalysis field (cashFlowMonthly, capRatePct, cocPct, dscr) and derive the difference by reading the displayed figure back from the shared formatter, so the three numbers in a row always agree."
  - "breakEvenText(key, be) returns { value, reason } so the at-zero cases carry both a value and a sentence."
  - "SensitivityLever keeps the prop name `state` but destructures it as `sens`: a local named `state` collides with the $state rune."
metrics:
  tasks: 3
  completed: 2026-12-13
---

# Phase 24 Plan 04: Lever UI pieces Summary

Pure copy module, inline Undo line and one lever component (number box, change label, range helper, note, slider injected as a prop), each tested.

## What was built

- `sensitivity-format.ts`: `changeLabel`, `valueText`, `rangeHelper`, `noteText`, `disabledReason`, `diffText`, `diffSrText`, `breakEvenLabel`, `breakEvenText`, `appliedMessage`, `announceApplied`, `undoneMessage`, `announceWhatIf`, plus constants (`LEVER_LABEL`, `NO_CHANGE`, `SAME_AS_SAVED`, `SLIDER_FAILED`, `SLIDERS_RESET`) and `leverText`. All figures use `@tran/core/format`; no `toLocaleString`.
- `SensitivityUndo.svelte`: a copy of the agent Undo line (header comment states why).
- `SensitivityLever.svelte`: props `lever`, `state`, `Slider` (type-only import of the slider), `sliderFailed`, `onsettle`. Typing writes a local `text` string; blur (via `onvalidate`) or Enter on the box commits through `state.commitText`. A commit whose text equals the shown text is skipped, so Enter followed by blur cannot clear a pull-back note. No `$effect`.
- `testing/SensitivityLeverHarness.svelte`, `SensitivityLever.browser.test.ts` (9 tests, real Chromium).

## Verification

- `pnpm exec vitest run apps/web/src/lib/features/investor/analyzer/sensitivity-format.test.ts`: 12 pass.
- `vitest run --config vitest.browser.config.ts SensitivityLever.browser.test.ts` (from apps/web): 9 pass.
- `pnpm check`, `pnpm lint`, `pnpm banned`, `pnpm ui:guard`: all exit 0 (lint shows one pre-existing warning in `GenerationPanel.svelte`).

## Deviations from Plan

1. [Rule 1] Local binding `state` conflicts with the `$state` rune (svelte-check errors); the prop is still named `state`, the local is `sens`. The harness constant is also `sens`.
2. The browser test asserts `toBeInTheDocument()` for the slider thumb rather than `toBeVisible()`: component tests load no CSS, so the thumb span has no size.
3. A disabled lever whose baseline is null (cash deal, blank rate) has no bounds; its disabled slider uses index range -1..1 so it renders at centre.
4. A rent change label for a value that rounds to the same dollar shows the percent from cents (for example "5.4%" for $1,950 against $1,850); the UI-SPEC's "5%" example for $1,950 is not index-consistent, so the test uses real step values ($2,060 is +3%).
5. The plan's `diffText(metric, ...)` ids were unspecified; chosen as DealAnalysis field names (plan 05 must use them).

UI-SPEC differences: none known in rendered structure. The lever wrapper carries `role="presentation"` to satisfy the a11y lint for the Enter handler.

## Known Stubs

None.

## Threat Flags

None. T-24-09 (typed text parsed and clamped only in `commitText`; browser tests cover out-of-range and non-numeric entry) and T-24-11 (copy in one module, swept by test and `pnpm banned`).

## Not verified

Visual appearance at 320/375/1280px, colour contrast (no CSS in component tests), and the panel integration (plans 05-06).

## Self-Check: PASSED

All six files exist; commits 66a7538b, 407793a0, c84914c6 present.
