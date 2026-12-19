---
phase: 24-investor-sensitivity-sliders
verified: 2026-12-13T00:00:00Z
status: human_needed
score: 4/4 success criteria verified (automated); owner UAT rows 1-6 pending
overrides_applied: 0
gaps: []
human_verification:
  - test: "24-HUMAN-UAT.md rows 1-6 (collapsed-row discoverability, phone feel, wording tone, 'Saved deal' heading, Apply/Undo/memo, layout 375/1280)"
    expected: "Owner accepts or requests changes"
    why_human: "Touch feel, tone and placement are judgement calls"
---

# Phase 24: Investor Sensitivity Sliders - Verification

**Goal:** an investor can test rent, rate and vacancy changes against a saved deal without disturbing the saved deal.
**Status:** human_needed (all automated evidence holds; only owner UAT pending). Not re-run by me: builds and E2E (per instruction). Ran: `sensitivity.test.ts` + `sensitivity-state.svelte.test.ts`, 85/85 pass.

## Success criteria

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 1 | Three sliders with number inputs; baseline vs adjusted side by side with deltas | VERIFIED | Panel mounted at `AnalyzerPage.svelte:683` (`<SensitivityPanel state={sens} saved={s.analysis} />`, `sens = new SensitivityState(s)` at :68, real page state, not a harness). Whatif = `analyze(applySensitivity(parsed.inputs, effective))` (`sensitivity-state.svelte.ts:116-124`); no second formula set. Browser + E2E specs exist. |
| 2 | Saved deal, autosave, memo, print stay on baseline until Apply | VERIFIED | `analyzer-page.svelte.ts` contains no "sensitiv"; only crossings are `generation` counter and `apply()`, which writes three form strings (`sensitivity-state.svelte.ts:256-297`). Production wiring has `SensitivityState` only in `AnalyzerPage.svelte` (grep). Memo/print files do not import it. |
| 3 | Reset returns to baseline; results equal saved exactly | VERIFIED | `applySensitivity` returns the identical input object when nothing differs (`sensitivity.ts:78`); test uses `toBe(inputs)` on all nine `REFERENCE_CASES` plus `analyze()` `toEqual` and a generated-deals property (`sensitivity.test.ts:37-60`). `reset()` nulls all overrides (state.ts:220). |
| 4 | Break-evens: rent, vacancy, rate at cash flow 0; rent at DSCR 1.0 | VERIFIED | `breakEvens()` returns all four (`sensitivity.ts:230-279`) via integer bisection over unchanged `analyze()`; DSCR test is integer compare (`dscrOk`, :203). Every no-solution reason is a code with copy in `sensitivity-format.ts`. D-22 note present at `SensitivityPanel.svelte:365`. No lender-threshold readout found (grep "lender/threshold" empty). |

## Requirements

| Req | Status | Evidence |
|-----|--------|----------|
| INV-07 | SATISFIED | SC1 + sensitivity core tests; lever bounds/clamp/index tests |
| INV-08 | SATISFIED | SC2, SC3; apply/undo round trip against `parseForm`; E2E "no writes" |
| INV-09 | SATISFIED | SC4; crossing properties (adjacent-crossing `g(x)` and not `g(x+1)`), reasons tests |

REQUIREMENTS.md still shows INV-07..09 as Pending/unchecked: bookkeeping to update after owner UAT, not a code gap.

## Mutation tests (24-VALIDATION.md)

| Mutation | Recorded failure | Verdict |
|----------|------------------|---------|
| 1 D-12 whole-inputs tag / drop base compare | 24-03-SUMMARY: A = 3 named failures (value variant; reference variant 13), B = 2 named failures | recorded, real |
| 2 D-17 leak into draft/snapshot | 24-03 mutation C (2 unit failures; found and fixed a vacuous scan: empty slice, now asserts slice contains `estimates`); 24-06 mutation C E2E: write counter 4 -> 5 failed | recorded, real |
| 3 D-18 `rateMilli * 0.001` and `{...inputs}` copy | 24-01-SUMMARY: 5 failed and 13 failed with Object.is messages; round-value list shown insufficient, loop over all 25,001 thousandths | recorded, real |
| 4 once-only slider import | 24-05-SUMMARY: 1 failed ("called 1 times, but got 2 times"), reverted 23/23 | recorded, real |

Assertions spot-checked: `toBe` (identity) for centre, `toEqual` of full analysis; not vacuous.

## Decisions

| Decision | Status | Evidence |
|----------|--------|----------|
| D-12 per-lever baseline tag | Honoured | primitive `$derived` baselines + `Tag{base,gen}` (state.ts:63-100) |
| D-17 isolation | Honoured | no import of sensitivity in page state/draft; structural scan test |
| D-18 centre exact | Honoured | identity return (`sensitivity.ts:78`), `rateMilli / 1000` |
| D-05 typed exact, clamp with note | Honoured | `commitText` (state.ts:192-218), WR-02 pulls over-limit back |
| D-10/D-11 Apply writes all moved levers | Honoured | state.ts:256-297 |
| D-21 inline Undo, no toast, no new dep | Honoured | `SensitivityUndo.svelte`; no toast/sonner grep hits; `git diff ea8adb15 HEAD` on root/web/core package.json and pnpm-lock.yaml is empty |
| D-22 DSCR note | Honoured | Panel :365 |
| D-24 whole-dollar rent re-checked | Honoured | `rentSolve` re-tests predicate |
| D-16 lazy slider | Honoured | `load-slider.ts` single import site; mutation 4 |
| Lender threshold deferred | Honoured | not built |

## Rent solver fix c56aa6d9 (review)

`rentSolve` (sensitivity.ts:208-228): bisection yields an adjacent cent crossing (g(hi) true, g(hi-1) false), rounds up to a dollar, then (a) up to 6 forward steps until `at` passes, (b) walks down while the dollar below still passes. Returned value is only ever one for which `at(dollars)` is true, so cash flow is never negative (or DSCR below 1) at the returned rent. Walk-down is bounded: it begins at most about a dollar above the true crossing, and each step needs `at()` to pass, which needs consecutive passing dollars; worst case degenerate non-monotone input is bounded by `dollars/100` analyze calls and stops at the $100 floor (`at(0)` is already false). Slight caveat: it finds a local adjacent crossing, not a proven global minimum, if cash flow were non-monotone in rent (rounding jitter only). The commit changed source only; no test was added specifically for the walk-down, but the existing adjacent-crossing property (test lines ~325-335) covers the outcome. Minor note, not a blocker.

## Anti-patterns

No TODO/FIXME/XXX/HACK/placeholder in new source or e2e spec; no `.skip`, `.only`, `fixme` in new test files. No hard-coded sample values in production paths seen. `lanes.ts` lists the sensitivity unit and browser tests.

## Concerns (non-blocking)

1. Owner UAT 1-6 pending (collapsed row sits below the fold at 1280x900, flagged by the team).
2. REQUIREMENTS.md/ROADMAP checkboxes not yet ticked.
3. Walk-down has no dedicated regression test (see above).
4. Plan 07 has no SUMMARY (expected, paused at owner checkpoint).

## UAT outcome (2026-12-18)

The owner delegated the UAT on 2026-12-18. Of 9 rows in 24-HUMAN-UAT.md: 8 passed or accepted (rows 2, 5, 6, 8 checked on the owner's behalf by script or arithmetic; rows 1, 3, 4, 7 accepted at the recommended default), 1 deferred (row 9, optional: a real screen reader announcing the Apply message). Status stays `human_needed` for that one deferred row, carried as open debt, not as a pass.
