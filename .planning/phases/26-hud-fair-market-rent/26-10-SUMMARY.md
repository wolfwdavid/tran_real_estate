---
phase: 26-hud-fair-market-rent
plan: 10
subsystem: ui
tags: [hud, fmr, investor, analyzer]
requires:
  - phase: 26-hud-fair-market-rent
    provides: "26-08 FmrBenchmark, 26-09 fmrLoad prop pattern"
provides:
  - "FmrBenchmark in the analyzer income area, keyless, fed from the typed address and bedrooms"
  - "AnalyzerFmrHarness in lib/testing and browser-project stubs for $app/state and $app/navigation"
affects: [26-12]
tech-stack:
  added: []
  patterns: ["harness outside features/investor so the #lib/data boundary test stays green"]
key-files:
  created:
    - apps/web/src/lib/features/investor/analyzer/AnalyzerForm.fmr.browser.test.ts
    - apps/web/src/lib/testing/AnalyzerFmrHarness.svelte
    - apps/web/src/lib/testing/app-state.stub.ts
    - apps/web/src/lib/testing/app-navigation.stub.ts
  modified:
    - apps/web/src/lib/features/investor/analyzer/AnalyzerForm.svelte
    - apps/web/vitest.browser.config.ts
key-decisions:
  - "The block sits after the {#if port.source()} guard in the incomeAutofill snippet with no wrapper; AnalyzerPage is untouched"
requirements-completed: []
duration: 40min
completed: 2026-12-17
---

# Phase 26 Plan 10: Investor analyzer placement Summary

**The analyzer's Income fieldset now shows the HUD Fair Market Rent line as soon as the address ends in a comma-separated ZIP and bedrooms is a whole number, with no key and no change to any analyzer input or result.**

DATA-06 and DATA-08 are intentionally NOT marked complete (owner UAT first).

## Task Commits

1. Task 1, form + harness + stubs + browser test: `7c8b832e`
2. Task 2: no source change (mutation evidence below)

Housekeeping commits made before this plan: `230b387f` (STATE `completed_plans` 36 to 39) and `05e4d75c` (test-lane sweep split).

## Tests

- `AnalyzerForm.fmr.browser.test.ts`: 14 passed (10 `test` blocks, one is a 5-row `test.each`). Keyless live shows the figure with no autofill button and 0 spends; with a key the block shows beside "Autofill rent estimate"; sample mode shows the Sample-tagged block and never calls the HUD loader; five no-block cases (no comma, four-digit tail, ZIP in the middle, empty bedrooms, bedrooms 21) leave no `[data-fmr]` and no `.border-t.pt-6` element and make no load; the block follows typing and disappears when the ZIP is edited off; bedrooms 5 shows the over line with no load; focus stays in the address field, only the address input value changes, and the block holds no button or input; the heading is a `p` inside a named `role=group`, no h3; axe clean for figure and note-open; with no `fmrLoad` the real loader requests `data/hud-fmr/fmr.json`.
- `investor-port.test.ts` 21 passed (boundary test green). `lane-configs.test.ts` and `test-lanes.test.ts` 41 passed.
- `pnpm check` 0 errors, `pnpm lint` exit 0 (one pre-existing unused-directive warning in `GenerationPanel.svelte`, not touched), `pnpm banned` 496 files, `pnpm ui:guard` 82 files.

## Deviations

1. **[Rule 3 - Blocking] Browser test project could not mount the real form.** `AnalyzerPage.svelte` imports `$app/state` and `$app/navigation`, which only `$app/paths` had a stub for, so the test file failed to load. Added `app-state.stub.ts` and `app-navigation.stub.ts` under `lib/testing/` and aliased both in `apps/web/vitest.browser.config.ts` (the browser-serial config extends it). Node-project tests, which use `vi.mock` for these ids, are unaffected.
2. `fmrLoad` is passed as `load={fmrLoad}` (the plan 09 pattern) rather than conditionally. In Svelte 5 an `undefined` prop takes the component default, so `loadHudFmr` stays the default; the last test proves the request target.
3. The harness builds its own stub runtime from `mode`, `keyed` and `onspend` props instead of the test passing a runtime, so the test file needs no `#lib/data` import at all. The location was checked: `lib/testing/` is covered only by the catch-all DATA_INTERNALS rule (barrel allowed) and SHARED_NO_PORTALS does not apply to it.

## Mutation evidence

| Mutation | Red |
|---|---|
| X3: `<FmrBenchmark>` moved inside `{#if port.source()}` | 8 red, all keyless cases: "keyless live: a ZIP-tailed address ...", "sample mode reads the sample file ...", "the block appears while typing ...", "bedrooms 5 shows the over line ...", "typing the address never moves focus ...", "the heading is a labelled paragraph ...", "axe is clean ...", "without fmrLoad the real loader requests ..."; the keyed case stayed green as intended |
| X4a: ZIP taken with a loose `/(\d{5})/` match anywhere in the address | 2 red: "no comma before the ZIP: no block ..." and "a ZIP in the middle of the text: no block ..." |
| X4b: ZIP taken from a different field (`s.form.name`) | 9 red, every case that expects a figure or the over line |

Each reverted with `git checkout --`; the re-run was 14 passed and `git status` showed the form clean.

## Known Stubs

None.

## Threat Flags

None. No new host, route or storage; the block is props-only and the investor boundary test is green.

## Self-Check: PASSED
