---
phase: 24-investor-sensitivity-sliders
fixed_at: 2026-12-13T17:33:08Z
review_path: .planning/phases/24-investor-sensitivity-sliders/24-REVIEW.md
iteration: 1
findings_in_scope: 10
fixed: 10
skipped: 0
status: all_fixed
---

# Phase 24: Code Review Fix Report

**Fixed at:** 2026-12-13T17:33:08Z
**Source review:** .planning/phases/24-investor-sensitivity-sliders/24-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope: 10 (CR-01, WR-01 to WR-07, IN-04, IN-05)
- Fixed: 10
- Skipped: 0
- Left alone as instructed: IN-01, IN-02, IN-03

All eight Critical and Warning findings are logic fixes. Each has a regression test that was run
and seen to fail before the fix and pass after, but syntax and tests do not prove the behaviour is
what the owner wants, so each is marked **fixed: requires human verification**. The points that
most need a look are listed under "Decisions to confirm".

Work was done on `main` in the main working tree, one commit per finding, with no branch or
worktree created (project rule for this run). The unrelated change in `.planning/config.json` was
not touched or staged.

## Fixed Issues

### CR-01: Break-even readouts and the what-if announcement ignore masked inputs

**Status:** fixed: requires human verification
**Files modified:** `packages/core/src/finance/sensitivity.ts`, `apps/web/src/lib/features/investor/analyzer/sensitivity-state.svelte.ts`, `sensitivity-format.ts`, `SensitivityPanel.svelte` (same folder)
**Commit:** 11ae9d69
**Applied fix:** `SensitivityState.breakEvens` now returns `{ value: null, reason: 'unavailable' }`
for the three cash-flow readouts when `parsed.masked.cashFlow` is set, and for the DSCR readout
when `parsed.masked.dscr` is set, so the panel shows the UI-SPEC line "Not available until the
marked fields in the deal form are fixed." and no number. The settle announcement is built from
the same masked figures the table uses, so it reads "What if: monthly cash flow not available."
The solver's own fall-through got its own code, `no-solution`, so the form-error copy is never
shown for a solver miss.
**Tests added:** state test "break-evens are not available while a masked deal field feeds them";
browser test "masked deal field: break-evens and the settle announcement show no figures"; the
format test's code list gained `no-solution`.

### WR-01: Lever notes survive load, open deal, sample and Clear analysis

**Status:** fixed: requires human verification
**Files modified:** `sensitivity-state.svelte.ts`
**Commit:** 909e8515
**Applied fix:** A note is stored with the same tag an override carries (the lever's saved value
and the page load generation) and `note()` returns it only while both still match. Load, open
deal, sample and Clear analysis all go through `load()`, which bumps the generation, so they clear
notes at the same point they clear overrides. A note also goes when its lever's saved value changes
by a path that fires no input event (rent autofill).
**Tests added:** "load, sample and clear drop every lever note"; "a note goes when its lever gets a
new saved value by any path".

### WR-02: A typed value beyond the parser's own limit is reported as "Not a number"

**Status:** fixed: requires human verification
**Files modified:** `sensitivity-state.svelte.ts`
**Commit:** 80ae3264
**Applied fix:** In `commitText`, the parsers' `too-large` (money) and `out-of-range` (percent,
rate) errors are passed to the clamp as a value above every limit, so the lever goes to the slider
limit with the out-of-range note. Other parse errors still give the not-a-number note.
**Tests added:** "a number above what the box itself accepts is pulled back, not called
not-a-number" (rate 30, vacancy 150, rent 200,000,000, a 16-digit rent; and `3o`, `7.1234`, `1e3`,
`2,0` still invalid).

### WR-03: Undo restores the whole `sources` object

**Status:** fixed: requires human verification
**Files modified:** `sensitivity-state.svelte.ts`
**Commit:** 6e968892
**Applied fix:** The Undo record keeps only the rent source as it was before Apply, and Undo puts
back that one entry (or removes it when there was none). Every other provenance entry is left as
it is at the time of Undo.
**Tests added:** "undo puts back only the rent source and keeps provenance written after Apply".

### WR-04: The Undo line outlives form changes that do not fire `input`

**Status:** fixed: requires human verification
**Files modified:** `sensitivity-state.svelte.ts`, `sensitivity-format.ts`, `SensitivityPanel.svelte`
**Commit:** 31dff864
**Applied fix:**
- The Undo record stores the page's deal snapshot as Apply left it, and `undoAvailable` is true
  only while the current snapshot equals it. It is a `$derived`, with no effect. Any later change
  to the deal, typed or programmatic, removes the line.
- `undo()` returns the saved values it actually put back (`Levers`), an empty object when every
  written field had changed, or `null` when there is no record. The panel announces from that
  result, so only restored fields are named.
- When Undo restores nothing the panel announces "Nothing to undo: those fields were changed
  since." and focus always moves to Apply to deal.
**Tests added:** state tests "the Undo line goes on any later form change, with or without an input
event" and "undo reports only the fields it put back, and an empty result when none"; format test
"undo names only what was restored"; browser tests "Undo announces what it restored", "a form
change with no input event retires the Undo line" and "Undo that restores nothing says so and
keeps focus on Apply".
**Existing tests changed:** five assertions on `undo()` in `sensitivity-state.svelte.test.ts`
compared its result with `true` or `false`. The return type changed, so they now compare with the
exact restored values or `null` (for example `toEqual({ rateMilli: 7000, vacancyBps: 500 })`).
The old expectation was not wrong about behaviour; a boolean could not say which fields were
restored, which is the defect. The new assertions are stricter, and no scenario was removed.

### WR-05: Old notes are re-announced on every later settle

**Status:** fixed: requires human verification
**Files modified:** `SensitivityPanel.svelte`, `SensitivityLever.svelte`
**Commit:** 55d8760c
**Applied fix:** `onsettle` now carries the lever that settled. The debounced announcement uses that
lever's note only: an invalid note on it replaces the figures sentence, a pulled-back note precedes
it, and a note on any other lever is ignored.
**Tests added:** browser test "settle announcement carries only the note of the lever that just
changed" (the first test of the debounced announcement).

### WR-06: A dormant override comes back to life

**Status:** fixed: requires human verification
**Files modified:** `sensitivity-state.svelte.ts`, `AnalyzerPage.svelte`
**Commit:** e0513001
**Applied fix:** `clearFor` also accepts the two radio group names that switch a lever off:
`expense-vacancy-unit` drops the vacancy override and `financing` drops the rate override. The
form's `oninput` handler passes the target's `name` when it has no id (radios have none). A blank
rate was already covered, because typing in the rate field calls `clearFor('rate')`.
**Tests added:** state test "a lever that becomes unavailable loses its what-if value for good";
E2E test "a lever that becomes unavailable does not come back moved" (unit to dollars and back,
all cash and back).

### WR-07: An invalid vacancy field is treated as a saved 0%

**Status:** fixed: requires human verification
**Files modified:** `packages/core/src/finance/sensitivity.ts` (one new member of the reason union), `sensitivity-state.svelte.ts`, `sensitivity-format.ts`
**Commit:** 2f4887cc
**Applied fix:** When the vacancy line is a percent line and its field has a parse error, the
vacancy lever's availability is `{ ok: false, reason: 'field-error' }`. The lever renders disabled
with a reason, `commitText` and `setIndex` ignore it, and Apply cannot write over the invalid text.
A blank vacancy line is still a saved 0%. A dollar line keeps its own reason.
**Tests added:** state test "an invalid vacancy field makes the vacancy lever unavailable, never a
saved 0%"; browser test "an invalid vacancy field disables the vacancy lever with a reason"; the
format test checks the reason copy.

### IN-04: E2E loops that can pass with zero elements

**Status:** fixed
**Files modified:** `apps/web/tests/e2e/investor/sensitivity.spec.ts`
**Commit:** a5264497
**Applied fix:** Both `.all()` loops are preceded by a count assertion (`toHaveCount(1)` for the
cash-flow row after Apply, `toHaveCount(4)` after Reset). Only this part of IN-04 was in scope; the
fixed sleeps, the property-test coverage counter and the other items in IN-04 are unchanged.
**Tests added:** none (test-only change, so there is no failing-first run).

### IN-05: `measure-route-js.mjs` failure modes

**Status:** fixed
**Files modified:** `scripts/measure-route-js.mjs`, `scripts/measure-route-js.test.ts` (new file)
**Commit:** 3272cb60
**Applied fix:** The page path must be a file (`statSync(...).isFile()`), and both measurements run
inside a `try/catch`. Every failure prints one line and exits 1.
**Tests added:** `scripts/measure-route-js.test.ts`: a directory path, and a page with a reference
the build does not hold.
**Not done (outside the stated scope):** backslash normalisation of the route label, and checking
that the page path stays inside the build directory.

## Not changed, as instructed

- **IN-01** (panel body rendered while collapsed)
- **IN-02** (thumb at index 0 while the lever is moved)
- **IN-03** (assumptions that hold only for form-built deals)

## Wording not in 24-UI-SPEC

| String | Where | Why |
|--------|-------|-----|
| **Nothing to undo: those fields were changed since.** | announced when Undo restores nothing (WR-04) | UI-SPEC has no wording for this state. Taken from the review's suggested fix. Through the UI it can only happen when Undo is pressed in the same instant as a programmatic change, because the line is otherwise already gone |
| **Apply undone.** | announced when a field was restored but has no value to name | Short form of the UI-SPEC sentence "Apply undone. {restored} restored." Only reachable in the same race |
| **Not available** | break-even reason for the new `no-solution` code (CR-01) | Reuses the words the table already uses for a missing figure. Not reachable with valid inputs, as far as the review could tell |

Two UI-SPEC strings are reused in a second place, with no new wording: "Not available until the
marked fields in the deal form are fixed." is also the disabled reason of the vacancy lever when
its field is invalid (WR-07), because UI-SPEC's disabled-reason table has no row for that case.

## Decisions to confirm

1. **WR-04, what retires the Undo line.** The line now goes on any change to the deal after Apply,
   including a change to a field Apply did not write (for example a value autofill of the price).
   The review suggested keeping the line while at least one written field still holds. The
   stricter rule was chosen because UI-SPEC says the line "stays until the next deal form edit".
   Effect: after Apply of rent and rate, a rent autofill removes the Undo line, so the rate can no
   longer be undone from the panel. `undo()` itself still restores only fields that hold what Apply
   wrote.
2. **WR-04, the snapshot compares parsed values.** Blur formatting is not a change. A programmatic
   change that is later reversed exactly makes the line show again.
3. **WR-02, negative numbers.** A typed negative value (`-1`) still gets the not-a-number note. An
   existing test pins this, and the parsers report `negative` before they check that the rest is a
   number, so `-abc` and `-1` cannot be told apart without re-parsing. D-05 could be read as
   "pull it back to the lower limit". Not changed.
4. **WR-07, no re-validation in Apply.** The review also suggested calling `page.validate()` for
   each field Apply writes. It was not added: with this fix Apply can no longer write to a field
   that has an error, so there is no stale error to clear.
5. **WR-06, financing toggle.** Switching to All cash and back now discards a what-if rate, which
   the review left as a choice.

## Seen while fixing, not fixed

- The settle announcement is sent one second after the last lever move even when Apply, Undo or
  Reset was pressed in between, so it can replace "Applied to deal..." or "Apply undone..." in the
  live region. Seen in a browser test run (the region read "What if: monthly cash flow $571, same
  as the saved deal." after Apply and Undo). Not one of the review's findings. The new browser
  tests wait for that message before they press Undo.

## Verification

Run once each after the last fix, one command at a time.

| Command | Result |
|---------|--------|
| `pnpm check` | pass, 0 errors, 0 warnings (web 3273 files, extension 1067 files) |
| `pnpm lint` | pass, 0 errors, 1 warning in `apps/web/src/lib/ai/ui/GenerationPanel.svelte` (unused eslint-disable, not touched by this work) |
| `pnpm banned` | pass, 474 files |
| `pnpm ui:guard` | pass, 82 files |
| `pnpm exec vitest run packages/core/src/finance --maxWorkers=2` | pass, 15 files, 337 tests |
| `pnpm exec vitest run apps/web/src/lib/features/investor/analyzer scripts/measure-route-js.test.ts --maxWorkers=2` | pass, 13 files, 282 tests (analyzer 12 files and 280 tests, script 1 file and 2 tests) |
| Browser component tests, `SensitivityLever.browser.test.ts` and `SensitivityPanel.browser.test.ts` | pass, 2 files, 38 tests |
| `pnpm build:root` | pass |
| Playwright `--project=root --workers=2`, `sensitivity.spec.ts`, `analyze.spec.ts`, `memo.spec.ts` | pass, 30 of 30 |
| `pnpm build:sub` | pass |
| Playwright `--project=sub --workers=2`, same three specs | pass, 30 of 30 |

Failing-first runs: the new state, format, browser and script tests for CR-01, WR-01, WR-02,
WR-03, WR-04, WR-05, WR-06 (state test), WR-07 and IN-05 were each run before the fix and failed
for the expected reason.

The existing isolation tests are unchanged and pass. `analyzer-page.svelte.ts`, `NumericField.svelte`,
the shared slider, `deal-data.ts` and `draftRepo.ts` were not edited, and no dependency or Dexie
schema change was made.

## Not verified

- The WR-06 E2E test was not run against a build without the fix. Its state test was.
- The new browser test "Undo announces what it restored" passed before the fix as well; it covers
  the normal path and is not a failing-first test.
- Nothing was checked with a screen reader. Announcements were read from the announcer's message
  in tests.
- The autofill paths in WR-03 and WR-04 were tested by making the same writes autofill makes
  (replacing `form` and `sources` with no input event), not by pressing the autofill buttons.
- The `configured` Playwright project, the full unit suite outside the two folders above, and
  `pnpm audit:deps` were not run.
- Nothing was pushed.

## Follow-up

The item under "Seen while fixing, not fixed" is now fixed.

**Commit:** 128a3627 (`fix(24): cancel the pending settle announcement when Apply, Undo or Reset is pressed`)
**Files modified:** `SensitivityPanel.svelte`, `SensitivityPanel.browser.test.ts`
**Applied fix:** The settle timer is held in a plain variable. Apply, Undo and Reset clear it just
before they announce their own message, and only when they actually act (a press on an inactive
button cancels nothing). The effect's cleanup clears the same timer, which also covers unmount.
**Tests added:** browser tests "a press inside the settle window keeps its own announcement" for
Apply, Reset and Undo: move a lever, press the button inside the one-second window, wait 1.5
seconds, and check the live region still holds the button's message.
**Failing first:** all three failed before the fix. The region read "What if: monthly cash flow
$230, same as the saved deal." in place of the Apply message, and "What if: monthly cash flow $184,
same as the saved deal." in place of the Reset and Undo messages.
**Existing tests changed:** the two WR-04 browser tests that waited for the settle message after
Apply no longer wait, because that message is now cancelled; the helper they used was removed.
Their assertions are unchanged.

| Command | Result |
|---------|--------|
| `SensitivityPanel.browser.test.ts` | pass, 1 file, 31 tests |
| `pnpm check` | pass, 0 errors, 0 warnings |
| `pnpm lint` | pass, 0 errors, the same 1 warning in `GenerationPanel.svelte` |

Not re-run after this commit: the E2E specs, the unit suites, `pnpm banned` and `pnpm ui:guard`.

---

_Fixed: 2026-12-13T17:33:08Z_
_Fixer: gsd-code-fixer_
_Iteration: 1_
