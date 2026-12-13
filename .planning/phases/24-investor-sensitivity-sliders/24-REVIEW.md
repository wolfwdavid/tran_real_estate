---
phase: 24-investor-sensitivity-sliders
reviewed: 2026-12-13T17:10:14Z
depth: deep
files_reviewed: 20
files_reviewed_list:
  - packages/core/src/finance/sensitivity.ts
  - packages/core/src/finance/sensitivity.test.ts
  - packages/core/src/finance/index.ts
  - apps/web/src/lib/features/investor/analyzer/sensitivity-state.svelte.ts
  - apps/web/src/lib/features/investor/analyzer/sensitivity-state.svelte.test.ts
  - apps/web/src/lib/features/investor/analyzer/sensitivity-format.ts
  - apps/web/src/lib/features/investor/analyzer/sensitivity-format.test.ts
  - apps/web/src/lib/features/investor/analyzer/SensitivityLever.svelte
  - apps/web/src/lib/features/investor/analyzer/SensitivityLever.browser.test.ts
  - apps/web/src/lib/features/investor/analyzer/SensitivityPanel.svelte
  - apps/web/src/lib/features/investor/analyzer/SensitivityPanel.browser.test.ts
  - apps/web/src/lib/features/investor/analyzer/SensitivityUndo.svelte
  - apps/web/src/lib/features/investor/analyzer/load-slider.ts
  - apps/web/src/lib/features/investor/analyzer/AnalyzerPage.svelte
  - apps/web/src/lib/features/investor/analyzer/ResultsPanel.svelte
  - apps/web/src/lib/features/investor/analyzer/analyzer-page.svelte.ts
  - apps/web/src/lib/features/investor/analyzer/testing/SensitivityLeverHarness.svelte
  - apps/web/src/lib/features/investor/analyzer/testing/SensitivityPanelHarness.svelte
  - apps/web/tests/e2e/investor/sensitivity.spec.ts
  - scripts/measure-route-js.mjs
findings:
  critical: 1
  warning: 7
  info: 5
  total: 13
status: issues_found
---

# Phase 24: Code Review Report

**Reviewed:** 2026-12-13T17:10:14Z
**Depth:** deep
**Files Reviewed:** 20
**Status:** issues_found

## Narrative Findings (AI reviewer)

## Summary

Reviewed `git diff 579574a HEAD -- . ':!.planning'` plus the connected code (`analyze.ts`, `types.ts`, `parse.ts`, `cents.ts`, `expenses.ts`, `amortization.ts`, `form-model.ts`, `deal-data.ts`, `draftRepo.ts`, `NumericField.svelte`, `ExpenseLines.svelte`, `UnitToggle.svelte`, `AutofillButton.svelte`, `assert-budget.mjs`) against 24-CONTEXT (D-01..D-24) and 24-UI-SPEC.

What held up under tracing:

- **Core lever maths.** Centre identity (same object back), rate in thousandths, vacancy in basis points, clipping at 0 / 25% / 100% / `MAX_CENTS`, baseline rate 0%, zero rent, dollar vacancy. The form's own validation (rate 0 to 25, percent 0 to 100) keeps a baseline from ever sitting outside the hard limits, so the inverted-bounds case in `leverBounds` is not reachable.
- **Break-even solvers.** Bisection bounds, termination and the adjacent-crossing property are correct; the whole-dollar round-up is re-checked against the predicate; every no-solution reason is reachable and correct for valid inputs.
- **D-17 isolation.** No path was found from lever state to `draft()`, `dealSnapshot`, autosave, Dexie, the memo, a backup, the URL or logs. The only crossing is `apply()` / `undo()`.
- **Svelte 5 reactivity.** No state mutation inside a `$derived`, no effect loop, the announcement timer is cleaned up, the slider import has a once-only guard and a rejection handler, and `section?.scrollIntoView` is null-safe after unmount.

The defects are in the seams: what the panel shows when the deal form has an invalid field, the life cycle of notes and the Undo record, and typed values that the parsers reject before clamping can happen.

**How the findings were confirmed.** CR-01, WR-01, WR-02, WR-03, WR-04, WR-06, WR-07 and IN-02 were reproduced at the state level with a temporary probe test run through `pnpm exec vitest run <file> --maxWorkers=2` (the file was created under `apps/web/src/lib/features/investor/analyzer/`, run and deleted; `git status` afterwards shows only the pre-existing `.planning/config.json` change). The values quoted below are that probe's output on the sample deal. WR-05 and the UI halves of WR-03 / WR-04 (focus loss, the autofill path not firing `input`) are from reading the code, not from a browser run. No E2E suite, browser-project test or build was run.

## Critical Issues

### CR-01: Break-even readouts and the what-if announcement ignore masked inputs, so they show figures computed from a substituted 0

**File:** `apps/web/src/lib/features/investor/analyzer/sensitivity-state.svelte.ts:113-115`, `apps/web/src/lib/features/investor/analyzer/SensitivityPanel.svelte:147` and `:333-358`, `packages/core/src/finance/sensitivity.ts:211`

**Issue:** When an optional deal-form field is invalid, `parseForm` substitutes a safe value (0, or a default) and lists the affected metrics in `parsed.masked`, so that the Results panel and the what-if table show "—  Needs {field}" instead of a wrong number. The break-even block has no such guard: `breakEvens` is derived straight from `adjusted`, and the panel renders it unconditionally. UI-SPEC "No-break-even reasons" requires **"Not available until the marked fields in the deal form are fixed."** for any readout in this case. The `'unavailable'` reason that carries that copy is only ever returned by the `rentSolve` fall-through (round-up re-check failing six times), which is unrelated to form errors.

Concrete scenario (sample deal, reproduced):

1. Type `abc` into Property tax. `parsed.masked` becomes `{ noi, cashFlow, coc, capRate, dscr: 'expense:tax' }`; the table shows "—  Needs property tax" on all four rows.
2. The break-even list still shows plain values, now computed with tax = $0: "Rent for zero cash flow" moves from **$1,763 a month** to **$1,505 a month**, "Vacancy for zero cash flow" from 14.97% to 25.84%, "Interest rate for zero cash flow" from 8.656% to 10.369%. No reason line, no marker. The DSCR note is shown too.

The same root cause affects the debounced announcement: line 147 passes `saved?.cashFlowMonthly` and `sens.whatIf?.cashFlowMonthly` (raw analysis, not `numeric()`), so after a lever settles a screen-reader user hears "What if: monthly cash flow $X, up $Y from the saved deal" while the table says the figure is not available.

**Fix:** Mask in one place, the state, so the panel and any future reader agree:

```ts
// sensitivity-state.svelte.ts
readonly breakEvens: BreakEvens | null = $derived.by(() => {
	if (!this.adjusted) return null;
	const be = solveBreakEvens(this.adjusted);
	const m = this.page.parsed.masked;
	const na: BreakEven = { value: null, reason: 'unavailable' };
	return {
		rentCashFlow: m.cashFlow ? na : be.rentCashFlow,
		vacancyCashFlow: m.cashFlow ? na : be.vacancyCashFlow,
		rateCashFlow: m.cashFlow ? na : be.rateCashFlow,
		rentDscr: m.dscr ? na : be.rentDscr
	};
});
```

In `SensitivityPanel.svelte` build the announcement from the masked figures (`numeric(saved, ROWS[0])`, `numeric(sens.whatIf, ROWS[0])`). Give the `rentSolve` fall-through its own reason code so the form-error copy is not shown for a solver miss. Add a test: tax `abc` gives `reason: 'unavailable'` on all four readouts.

## Warnings

### WR-01: Lever notes survive load, open deal, sample and Clear analysis

**File:** `apps/web/src/lib/features/investor/analyzer/sensitivity-state.svelte.ts:47-51`, `:137-139`

**Issue:** Overrides are tagged with the baseline and the load generation, so a load makes them inert. `notes` carry no tag and nothing calls `sens.reset()` on load (`AnalyzerPage.svelte` only calls `clearFor` and `clearUndo`). UI-SPEC: "Load, open deal, sample deal, Clear analysis: all levers at centre, **notes** and Undo line cleared".

Scenario (reproduced): type `abc` in What-if rent and `99` in What-if vacancy on the sample deal, then load a deal whose rent is $3,000. `note('rent')` is still `{ kind: 'invalid', value: 200000 }` and the lever shows **"Not a number, so it stayed at $2,000."** under a box that reads $3,000; the vacancy lever still shows "Outside the slider range, so it was set to 15%." The same happens when a baseline changes by a path that does not fire `clearFor` (rent autofill).

**Fix:** Tag notes the way overrides are tagged and filter on read:

```ts
type LeverNote = { kind: 'clamped' | 'invalid'; value: number; base: number | null; gen: number };
note(lever: LeverName): LeverNote | null {
	const n = this.notes[lever];
	return n && n.base === this.#base(lever) && n.gen === this.page.generation ? n : null;
}
```

Extend the "load clears every lever" test to assert `s.note(...)` is null.

### WR-02: A typed value beyond the parser's own limit is reported as "Not a number" instead of being pulled back (D-05)

**File:** `apps/web/src/lib/features/investor/analyzer/sensitivity-state.svelte.ts:167-181`

**Issue:** `commitText` parses first and clamps second. `parseRateInput` fails above 25, `parsePercentInput` above 100 and `parseMoneyInput` above $100,000,000, and every failure is collapsed to `parsed = null`, so the clamp never runs.

Scenario (reproduced, sample deal, rate range 4% to 10%, vacancy 0% to 15%):

- What-if rate `30` gives `{ kind: 'invalid' }` and the note **"Not a number, so it stayed at 7%."** Expected by D-05: 10% with "Outside the slider range, so it was set to 10%."
- What-if vacancy `150` gives "Not a number, so it stayed at 5%." Expected: 15% with the out-of-range note.
- What-if rent `200,000,000` gives "Not a number", expected the upper limit.

`26` is rejected while `25` is clamped, so the behaviour flips at an arbitrary point inside "out of range".

**Fix:** Treat the parsers' range errors as out of range above the limit:

```ts
const r = parseRateInput(text);
parsed = r.ok
	? r.value === null ? null : Math.round(r.value * 1000)
	: r.error === 'out-of-range' ? Number.POSITIVE_INFINITY : null;
// same for parsePercentInput ('out-of-range') and parseMoneyInput ('too-large')
```

`clampToBounds` already maps anything above `max` to `max` with `clamped: true`. Add the three cases to the state test.

### WR-03: Undo restores the whole `sources` object, wiping provenance written after Apply

**File:** `apps/web/src/lib/features/investor/analyzer/sensitivity-state.svelte.ts:229`, `:266`

**Issue:** `apply()` snapshots every field's source and `undo()` assigns the whole snapshot back when the rent field is restored. Only `sources.rent` was changed by Apply. The Undo record is cleared by the form's `oninput`, but the autofill buttons write `s.form` and `s.sources` from click handlers (`AutofillButton.svelte:119-120`, `:173-174`) with no `input` event, so the Undo line is still live after them.

Scenario (reproduced at state level): move rent, Apply; then "Autofill value estimate" sets `sources.price = { source: 'rentcast', ... }`; press Undo. Before Undo: `{ price: rentcast, rent: edited }`. After: `{ price: sample, rent: sample }`. The price chip reverts to the old source and the wrong provenance is what Save writes to the deal.

**Fix:** Keep and restore only the rent entry:

```ts
// apply(): prevRentSource: $state.snapshot(this.page.sources.rent)
// undo():
const next = { ...this.page.sources };
if (u.prevRentSource === undefined) delete next.rent;
else next.rent = u.prevRentSource;
this.page.sources = next;
```

### WR-04: The Undo line outlives form changes that do not fire `input`, giving a wrong announcement or a silent no-op with focus lost

**File:** `apps/web/src/lib/features/investor/analyzer/SensitivityPanel.svelte:165-177`, `apps/web/src/lib/features/investor/analyzer/sensitivity-state.svelte.ts:259-280`, `apps/web/src/lib/features/investor/analyzer/AnalyzerPage.svelte:117-118`

**Issue:** Plan 05 deviation 3 says the "unrestored field is still listed" case "is not reachable once mounted" because form edits clear the Undo line. That holds only for edits that bubble an `input` event. The autofill "Use this estimate" and autofill-fill paths replace `s.form` without one.

Scenario A (reproduced at state level): Apply rent and rate; rent autofill then sets rent to 2,500; press Undo. Rate is restored, rent is not, and the announcement built from `lastApplied` and the current baseline is **"Apply undone. Rent $2,500, rate 7% restored."** Rent was not restored and $2,500 is the autofilled value.

Scenario B (reproduced at state level): Apply rent only; rent autofill changes rent; press Undo. `undo()` restores nothing, sets `#undo = null` and returns false; the panel returns before `announce` and before `focusApply()`. The Undo button the user just pressed unmounts, so focus falls to `<body>` and nothing is announced.

**Fix:** Return what was restored and always handle focus:

```ts
// state: undo(): Levers | null  -> the levers actually put back, or null when no record
// panel:
function undo() {
	const restored = sens.undo();
	if (restored === null) return;
	const any = Object.keys(restored).length > 0;
	announce(any ? undoneMessage(restored) : 'Nothing to undo: those fields were changed since.');
	focusApply();
}
```

Also retire the record whenever a written field no longer holds what Apply wrote, by making `undoAvailable` check `form.rent === wrote.rent` (and rate, vacancy) for at least one field, so the line disappears on any path, not just `oninput`.

### WR-05: Old notes are re-announced on every later settle, and an old "invalid" note suppresses the cash-flow announcement for the other levers

**File:** `apps/web/src/lib/features/investor/analyzer/SensitivityPanel.svelte:137-152`

**Issue:** The debounced announcement collects the notes of all three levers at fire time. A note stays "until that lever changes again", so it is still present when a different lever settles. Not run in a browser; read from the code.

Scenario 1: type `abc` in What-if rent (note: invalid). Then arrow the rate slider. One second later the message is only "Not a number, so it stayed at $2,000." because `notes.some((n) => n.kind === 'invalid')` is true, so the "What if: monthly cash flow ..." sentence is dropped. This repeats for every later move of rate or vacancy until the rent lever itself changes. Screen-reader users get no feedback for their slider moves.

Scenario 2: type `99999` in What-if rent (note: clamped). Every later settle of rate or vacancy re-announces "Outside the slider range, so it was set to $2,400." before the cash-flow sentence.

**Fix:** Announce only the note of the lever that settled:

```ts
let settledLever: LeverName | null = null; // plain, set by onsettle
const onsettle = (lever: LeverName) => { settledLever = lever; settled++; };
// in the timer:
const n = settledLever ? sens.note(settledLever) : null;
const parts = n ? [noteText(settledLever!, n)] : [];
if (n?.kind !== 'invalid') parts.push(announceWhatIf(...));
```

Pass the lever from `SensitivityLever` (`onsettle={() => onsettle(lever)}`). Add a browser test with fake timers or `expect.poll` on `announcementSequence()`; the debounced announcement currently has no test at all.

### WR-06: A dormant override comes back to life when the baseline returns by a path other than typing

**File:** `apps/web/src/lib/features/investor/analyzer/sensitivity-state.svelte.ts:83-87`, `:194-206`

**Issue:** An override whose tagged baseline no longer matches is kept, not dropped. `clearFor` drops it only for an `input` event on `#rent`, `#rate` or `#expense-vacancy-amount`. The vacancy unit toggle is a radio with no such id, and `switchUnit` rewrites the line programmatically.

Scenario (reproduced at state level): vacancy 5%, type 9 in What-if vacancy. Switch the Vacancy allowance line to "$ per month": the lever is disabled, `moved` is false. Switch it back to "% of rent": `convertExpenseUnit` round-trips to 5%, the tag matches again, and `effective.vacancyBps` is 900 with `moved === true`. The panel jumps back to a 9% what-if, "These figures are not saved" reappears and Apply is live, though the user's last action was editing the vacancy line in the deal form. D-12 and UI-SPEC say an edit of the vacancy field returns that lever to the new saved value.

The same happens for the rate lever on Mortgage, All cash, Mortgage (rate 8% what-if returns), which is more defensible since the rate field itself was not edited, but it is equally unannounced.

**Fix:** Drop an override the moment it goes dormant instead of keeping it. Without an effect, do it at the two programmatic call sites: call `sens.clearFor('expense-vacancy-amount')` from the expense `onvalidate`/unit-switch path (pass a callback into `ExpenseLines`, or handle the form's `change` event for `name$="-unit"` radios in `onFormInput`), and decide explicitly whether the financing toggle should clear the rate lever. Add a state test for unit pct to usd to pct.

### WR-07: An invalid vacancy field is treated as a saved 0%, and Apply over it leaves a stale field error

**File:** `packages/core/src/finance/sensitivity.ts:54`, `apps/web/src/lib/features/investor/analyzer/sensitivity-state.svelte.ts:117-119`, `:241-245`

**Issue:** `parseForm` turns an unparseable percent line into `bps: null` and masks the metrics. `leverBaselines` maps `null` to 0 (`v.bps ?? 0`), which is right for a blank line but not for an invalid one, and `leverAvailability` cannot tell the two apart.

Scenario (reproduced at state level): type `abc` in Vacancy allowance and blur (field turns red, "Enter a number, like 250000."). The What-if vacancy lever is enabled, reads 0%, "Same as the saved deal", range 0% to 10%. Type 5 and Apply: the field becomes `5`, but `shownErrors['expense:vacancy']` is not re-validated, so the now-valid field keeps its red border and error text until the next blur. Undo puts `abc` back and announces "Apply undone. Vacancy 0% restored."

**Fix:** In `SensitivityState`, treat a lever whose own field has a parse error as unavailable (`this.page.parsed.errors['expense:' + vacId]` for vacancy; rate and rent are already covered by null rate / not ready), with the existing "Not available until the marked fields..." style reason or a new short one. In `apply()`, call `this.page.validate(key)` for each field written so shown errors match the new values.

## Info

### IN-01: The panel body is rendered while collapsed, so what-if and break-evens are computed on every form keystroke

**File:** `apps/web/src/lib/features/investor/analyzer/SensitivityPanel.svelte:223-367`, `apps/web/src/lib/features/investor/analyzer/sensitivity-state.svelte.ts:112`

**Issue:** The comment "Lazy: Svelte only evaluates this when the panel reads it" is true, but the panel always reads it: content inside a closed `<details>` is still rendered by Svelte. With a ready deal, each keystroke in the deal form runs a second `analyze()` plus four bisection solvers (about 150 `analyze()` calls) for a panel the user has not opened. Performance is out of scope for this review; it is listed because the code comment states an intent the markup does not deliver.

**Fix:** Wrap the body in `{#if open}` (the `open` state already exists), or correct the comment.

### IN-02: The thumb can sit at index 0 while the lever is moved, and the same-index guard then blocks snapping to the grid

**File:** `apps/web/src/lib/features/investor/analyzer/sensitivity-state.svelte.ts:154-162`, `packages/core/src/finance/sensitivity.ts:98-100`

**Issue:** `leverBounds` lets `max` sit at the hard limit even when no index reaches it. Reproduced: baseline rate 24.9% gives `maxIndex: 0, max: 25000`; typing 25 is accepted (`moved === true`) with `index === 0`; `setIndex('rate', 0)` is then a no-op, so the lever is "moved" with the thumb at centre and End/Home at that index do nothing. The same guard keeps a typed off-grid value when the user presses End while already at the last index ($2,399 stays, not $2,400). Reset sliders still works.

**Fix:** In `setIndex`, only skip when the stored value already equals `leverValueAt(lever, base, i)` or when the call comes from a sync rather than a user move; or accept and document.

### IN-03: Assumptions that hold only for form-built deals

**File:** `packages/core/src/finance/sensitivity.ts:40-41`, `apps/web/src/lib/features/investor/analyzer/sensitivity-state.svelte.ts:200`

**Issue:** `vacancyLine` takes the first `kind: 'vacancy'` line while `analyze()` sums all of them, so with two vacancy lines the lever's baseline, its label and the "Vacancy for zero cash flow" readout describe one line, not the deal's vacancy. `clearFor` matches the literal id `expense-vacancy-amount`, so a vacancy line whose id is not `vacancy` loses the edit-and-edit-back protection. Neither is reachable from the form (one fixed vacancy line with id `vacancy`); both are reachable from hand-built or imported data, which UI-SPEC already acknowledges for "no vacancy line".

**Fix:** Disable the vacancy lever with a reason when more than one vacancy line exists, and derive the cleared id from the form's vacancy line instead of a literal.

### IN-04: Tests that cannot fail, gaps, and timing risks

**File:** `apps/web/tests/e2e/investor/sensitivity.spec.ts:112-115`, `:126`, `:148`, `:178`, `:191-192`, `:214-215`, `:340`; `apps/web/src/lib/features/investor/analyzer/SensitivityLever.browser.test.ts:60-69`; `packages/core/src/finance/sensitivity.test.ts:303-336`; `apps/web/src/lib/features/investor/analyzer/sensitivity-state.svelte.test.ts:164-173`

**Issue:**

- `for (const d of await locator.all()) await expect(d)...` (lines 191 and 214) passes with zero iterations if no `[data-sens-diff]` is rendered; `.all()` does not wait.
- Fixed sleeps around a 500 ms autosave debounce. The positive control (line 115) asserts a write happened 900 ms after Tab, which can miss under load; the negative test takes its `before` count 900 ms after Save, so a late write after that point fails it falsely. Use `expect.poll` for the positive side and wait for the draft stamp to settle before taking `before`.
- "typed exact value survives the slider syncing the same index" focuses the thumb and tabs away; nothing makes the slider call its setter, so the guard at `setIndex` line 158 is not exercised in a browser (the state test does cover it).
- The property tests wrap every assertion in `if (value !== null)` with no check that the generator ever produces a solvable deal; reference case A is the only unconditional cover.
- No test covers the debounced settle announcement, the Undo announcement, notes after a load, typed values above the parser limits, or break-evens with a masked field, which is where CR-01, WR-01, WR-02, WR-04 and WR-05 sit.
- The 295 px width test cannot fail on layout (no CSS is loaded); the file header says so.

**Fix:** Assert a count before each `.all()` loop (`await expect(locator).toHaveCount(4)`), replace sleeps with polls, add `fc.pre` or a coverage counter to the property tests, and add the missing cases alongside the fixes above.

### IN-05: `measure-route-js.mjs` failure modes

**File:** `scripts/measure-route-js.mjs:13-18`

**Issue:** Measurement-only script, so low stakes. `existsSync(join(dir, page))` is true for a directory, after which `readFileSync` throws `EISDIR` as an uncaught stack trace; `initialJs` / `initialCss` also throw on an unresolved reference and that too surfaces as a raw stack rather than the one-line message style used above it. On Windows a backslash path (`investor\analyze\index.html`) prints a route label with backslashes. `page` is not checked to stay inside `dir`.

**Fix:** Use `statSync(...).isFile()`, wrap the two measurements in `try/catch` printing `e.message` and exiting 1, and normalise `page` with `page.split(sep).join('/')` before building the label.

---

_Reviewed: 2026-12-13T17:10:14Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: deep_
