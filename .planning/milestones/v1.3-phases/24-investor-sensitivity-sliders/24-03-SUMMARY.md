---
phase: 24-investor-sensitivity-sliders
plan: 03
subsystem: investor-analyzer-web
tags: [sensitivity, what-if, runes, apply-undo, isolation]
requires: [24-01, 24-02]
provides: [SensitivityState]
affects: [sensitivity panel (plans 04-06)]
tech-stack:
  added: []
  patterns: [baseline-and-generation tagged overrides, no-effect runes state, undo record by field string]
key-files:
  created:
    - apps/web/src/lib/features/investor/analyzer/sensitivity-state.svelte.ts
    - apps/web/src/lib/features/investor/analyzer/sensitivity-state.svelte.test.ts
  modified:
    - apps/web/src/lib/features/investor/analyzer/analyzer-page.svelte.ts
decisions:
  - "Fields that read the constructor's page use $derived.by(() => ...) because TypeScript rejects `this.page` in a plain $derived field initializer ('used before its initialization')."
  - "A typed value that maps to the same thumb index as the current value is never overwritten by setIndex (D-05), so the slider cannot return to the exact baseline from an index-0 typed value; Reset or typing the baseline does."
metrics:
  tasks: 3
  completed: 2026-12-13
---

# Phase 24 Plan 03: What-if state Summary

`SensitivityState` holds the three levers with per-lever primitive baseline and load-generation tags, the derived What if analysis and break-evens, typed commits, and Apply/Undo against the deal form. The page state gained only a `generation` counter.

## What was built

- `sensitivity-state.svelte.ts`: public API as listed in the plan (`ready`, `baseline`, `availability`, `effective`, `moved`, `adjusted`, `whatIf`, `breakEvens`, `lastApplied`, `undoAvailable`, `shownValue`, `index`, `bounds`, `setIndex`, `commitText`, `note`, `reset`, `clearFor`, `apply`, `undo`, `clearUndo`). No effect, no timer, no data/port/agent import.
- `analyzer-page.svelte.ts`: one comment line, `generation = $state(0)`, and `this.generation += 1` first in `load()`. Nothing else; the word "sensitivity" does not appear; `draft()` is untouched.
- Tests: 23 in the new file (levers, D-12 tagging, typed commits, nine-deal Apply round trip against `parseForm`, Undo, structural scans). Analyzer directory: 9 files, 220 tests pass.

## Mutation evidence

Each mutation was applied to a copy-restored file, the analyzer test directory run, then the file restored byte-for-byte and the suite re-run green; `git diff` on both files was empty afterwards.

- **A (D-12, whole-inputs tag).** Tag compare replaced by the whole `parsed.inputs`.
  - Reference compare (as the plan words it): 13 failures, including the expected `edits to other fields keep the what-if` and `editing rent returns only the rent lever`. It is noisy because in the node project `parsed.inputs` is a new object on each unowned read, so every override dies at once.
  - Value compare (`JSON.stringify(parsed.inputs)`, isolates the intended fault): 3 failures: `edits to other fields keep the what-if` (`expected null to be 210000`), `editing rent returns only the rent lever` (`expected null to be 700`), `editing rate or the vacancy line returns only that lever` (`expected [ null, null ] to deeply equal [ null, 700 ]`).
- **B (D-12, drop the base compare).** 2 failures: `editing rent returns only the rent lever` (`expected 210000 to be null`) and `editing rate or the vacancy line returns only that lever` (`expected [ 8000, 700 ] to deeply equal [ null, 700 ]`).
- **C (D-17 leak, unit half).** `draft()` given a `generation` field and `#store` writing the value into `form.name`: 2 failures: `moving levers leaves the saved deal identical` (JSON of the draft differs) and `isolation structure > the page, deal data and draft modules never mention the what-if module` (`expected 'draft(): DraftInput {...' not to contain 'generation'`). The E2E half is plan 06.
- **D (reset on load).** `page.generation` compare removed from `effective`: 1 failure: `load clears every lever` (`expected true to be false`).

**Finding (test strengthened).** The first run of mutation C failed only the snapshot test: my draft-slice scan used `indexOf('startAutosave')`, which matches the header comment at the top of the file, so the slice was empty and the scan could never fail. The end marker is now `startAutosave(saver` searched after the start of `draft()`, and the test also asserts the slice contains `estimates` so an empty slice cannot pass. Re-run: both tests fail as above. Fix is in the third commit.

## Verification

- `pnpm exec vitest run apps/web/src/lib/features/investor/analyzer --maxWorkers=2`: pass (9 files, 220 tests).
- `pnpm --filter web check`: 0 errors, 0 warnings (after fixing the `used before its initialization` errors, see decisions).
- `pnpm exec eslint apps/web/src/lib/features/investor/analyzer` and `prettier --check` on the same directory: pass.
- `pnpm lint` (whole repo): fails at `prettier --check` on `apps/web/src/lib/features/renter/search/results-ui.test.ts`, last touched in commit 30a42a0, not by this plan. Not fixed (out of scope).
- Acceptance greps: `generation` 3 lines in the page file, `sensitivity` 0 there, `$effect`/timer/data-import in the state file 0.

## Deviations from Plan

- [Rule 3] `$derived` fields were converted to `$derived.by(() => ...)` for the TypeScript initialization-order error; behavior identical.
- Mutation A was run in two variants (see above) because the literal reference compare is too coarse to show the intended failure.
- Task 3's scan fix was committed as its own commit rather than folded into Task 2.

## Known Stubs

None.

## Threat Flags

None. T-24-06 (typed text parsed then clamped, invalid leaves the lever unchanged), T-24-07 (structural scan plus snapshot-equality plus mutation C) and T-24-08 (undo only restores fields still holding what Apply wrote) are covered by tests.

## Self-Check: PASSED

Files exist (sensitivity-state.svelte.ts and its test); commits f0ef48a, 893dbd2, ddbf663 present.
