# Phase 24: Investor Sensitivity Sliders - Research

**Researched:** 2026-12-11
**Domain:** Pure finance-core what-if overrides + break-even solvers, Svelte 5 runes UI on the deal analyzer, bits-ui slider a11y
**Confidence:** HIGH (all findings verified against the repo code; the one MEDIUM item is the monotonicity claim for rent, which the plan must prove with a property test)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** The number box beside each slider shows the actual adjusted value (for example $1,950 rent, 6.75% rate, 7% vacancy). The change from baseline (for example +5%) sits beside it as a small label.
- **D-02:** Rent slider: plus or minus 20% of the baseline rent, in 1% steps.
- **D-03:** Rate slider: plus or minus 3 percentage points around the baseline rate, in 0.25-point steps.
- **D-04:** Vacancy slider: plus or minus 10 percentage points around the deal's own vacancy, in 1-point steps, never below 0%.
- **D-05:** A typed value inside the range is used exactly (to the cent, or 0.01 of a point) and the slider thumb sits at the nearest position. A typed value outside the range is pulled back to the limit with a short note.
- **D-06:** Four rows get saved vs what-if figures with the difference: monthly cash flow, cap rate, cash-on-cash return and DSCR (the same four as the deal cards).
- **D-07:** The panel is its own section directly under the existing results panel. The existing results panel keeps showing the saved deal only.
- **D-08:** The panel starts collapsed behind a one-line row (shape: "Test rent, rate and vacancy") and opens on tap, at every width.
- **D-09:** Columns are headed "Saved deal" and "What if", with one line of note (shape: "These figures are not saved. Press Apply to deal to keep them."). Differences carry a sign and words, never colour alone.
- **D-10:** "Apply to deal" writes the what-if values into the deal form at once, with no confirm dialog. A toast offers Undo for a few seconds. The normal autosave then runs as it does for any form edit.
- **D-11:** One "Apply to deal" button applies every moved lever together, so the deal ends up equal to the What if column. No per-slider apply.
- **D-12:** If the investor edits rent, rate or vacancy in the deal form while sliders are moved, that one slider returns to the new baseline. Edits to any other field keep the what-if and both columns recalculate.
- **D-13:** Four readouts, exactly INV-09: the rent, the vacancy and the rate at which cash flow is zero, and the rent at which DSCR is 1.0. No lender-threshold readout.
- **D-14:** Break-evens follow the sliders: each one holds the other two levers at their what-if values. With all sliders at centre they describe the saved deal.
- **D-15:** A break-even is shown even when it lies beyond the slider's reach. When there is none, the readout gives a short reason (shapes: "No break-even: cash flow stays positive at any rate up to 25%", "No loan, so no DSCR"). Numbers, not verdicts.
- **D-16:** Use the installed shadcn slider. The first task measures the `/investor/analyze/` initial-JS budget before and after; fall back to native `<input type="range">` only if headroom is too small.
- **D-17:** Slider state lives outside `AnalyzerForm`. Dragging never autosaves, never marks a deal unsaved, never reaches memo or print, and makes zero Dexie writes. It resets on load, open deal and form reset, and is not stored between visits.
- **D-18:** No new analyzer math: a pure `applySensitivity` produces `DealInputs` and the unchanged `analyze()` runs twice. Integer cents and basis points throughout; sliders at centre equal the saved result exactly on the nine reference deals; the reset guard is mutation-tested.
- **D-19:** The rate slider is disabled on a cash deal or blank rate, and the vacancy slider is disabled when the deal has no vacancy line, each with a short reason.
- **D-20:** Copy stays within project rules: no advice or verdict wording, Fair Housing banned-terms gate passes, light theme only.

### Claude's Discretion
- How D-05's exact typed values are represented internally alongside D-18's integer-step rule.
- Upper bound for the rate break-even search (25% in the D-15 example) and the solver method (closed form or bisection).
- Exact wording of labels, notes, toast and disabled reasons; `aria-valuetext` and screen-reader announcements on settle; Undo duration.
- Whether the panel is available on the sample deal (default: yes, same behaviour).

### Deferred Ideas (OUT OF SCOPE)
- Editable lender DSCR target (typically 1.20 to 1.25) as a fifth break-even. Offered and declined for this phase.
- Out of scope: sliders for price or expenses, two-way grid, saving or naming scenarios, sliders on compare, deal cards, memo or print. No schema change, no new route, no new dependency.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| INV-07 | Rent, rate and vacancy sliders (each paired with a number input) show baseline and adjusted results side by side with deltas | Units table, `applySensitivity`, panel layout, a11y pattern below |
| INV-08 | Sliders do not disturb the saved deal, autosave, memo or print until "Apply to deal"; reset returns exactly to the saved result | State placement, seams for D-17, Apply/Undo mechanics, centre-equality design |
| INV-09 | Rent, vacancy and rate at which cash flow is zero, and the rent at which DSCR is 1.0 | Solver section (bisection over `analyze()`), the DSCR=cash-flow identity finding |
</phase_requirements>

## Summary

The phase is small in new maths and large in invariants. `analyze()` already takes every lever as an integer or a rate that is already a number: `rentCents`, the `kind: 'vacancy'` percent line in basis points, and `financing.annualRatePct`. A new pure module `packages/core/src/finance/sensitivity.ts` should hold `applySensitivity` and the solvers, and call the unchanged `analyze()`. [VERIFIED: packages/core/src/finance/analyze.ts, types.ts]

Three findings change the plan versus CONTEXT.md and the roadmap note, and the planner must surface them to the owner:
1. **`/investor/analyze/` is not budget-gated.** `scripts/assert-budget.mjs` gates only `tools/`, `for-*`, `feedback/`, `trust/`, `extension/` and merely reports `/` and `legal/*`. The route's initial JS measured **230.7 KB gz** in the existing build, against a 60 KB limit that does not apply to it. The slider chunk is **5.9 KB gz**, is not in the route's initial closure today, and stays out of it if imported lazily. D-16 is satisfied with huge headroom, so use the shadcn slider. [VERIFIED: ran `initialJs()` from scripts/assert-budget.mjs on apps/web/build, 2026-12-10 18:22 build]
2. **`svelte-sonner` is not installed and no toast component exists** (no `sonner` in any package.json, no `ui/sonner`). With no new dependencies allowed, "a toast offers Undo" must be built from existing parts. Use the inline persistent undo line pattern already shipped in `features/agent/ui/UndoStatus.svelte` (copy into investor, the ESLint portal boundaries forbid importing from `features/agent`; verify in lint) and announce via `announce()`. This deviates from "a few seconds"; a persistent line is also friendlier to WCAG 2.2.1. [VERIFIED: grep apps/web/package.json, src/lib/components/ui listing]
3. **DSCR = 1.0 and cash flow = 0 are the same rent.** `cashFlow = NOI - P&I` and `dscr = 12*NOI / 12*P&I`, so `DSCR >= 1` is exactly `cashFlow >= 0` whenever a loan exists. Readout 4 will always equal readout 1 (when there is a loan). INV-09 requires both, so show both, but the planner should add a one-line explanatory note and ask the owner whether this is what they intended (the deferred lender-threshold readout, e.g. 1.20, is what would make it informative). [VERIFIED: analyze.ts lines 99-110]

**Primary recommendation:** Store the what-if as three nullable absolute overrides in a new sensitivity state class (cents, thousandths of a percentage point, basis points), each tagged with the baseline it was made against. `applySensitivity(inputs, overrides)` replaces only non-null levers, so "at centre" is the identical `DealInputs` object path and equality with the saved result is exact by construction. Solve break-evens with integer bisection over `analyze()`; do not use closed forms.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Apply overrides to DealInputs, break-even solvers | `packages/core` (pure TS) | - | Project rule: decision logic is pure and in core; Svelte only renders |
| Override state, baseline tagging, reset/apply/undo orchestration | Browser: `.svelte.ts` page-state class | - | Needs runes; must stay out of `AnalyzerForm` and out of `dealSnapshot`/`draft()` |
| Saved vs what-if comparison panel, sliders, number boxes | Browser (Svelte components) | - | Rendering and a11y only |
| Persistence | Dexie draft row, written only from the form | - | Sliders must make zero writes (D-17) |
| Lazy slider chunk | Static build (dynamic `import()`) | - | Keeps slider bytes off initial JS, same as AffordabilityResult |

## Standard Stack

No new packages. Everything is already installed. [VERIFIED: apps/web/package.json, node_modules]

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| bits-ui (via `#lib/components/ui/slider`) | 2.22.0 | Slider primitive; `onValueChange`, `onValueCommit`, `step`, `min`, `max`, `disabled`, `thumbProps` ARIA pass-through | Already installed and restyled; used by AffordabilityResult |
| `@tran/core/finance` | workspace | `analyze`, `mulBps`, `parseMoneyInput`, `parsePercentInput`, `parseRateInput`, `REFERENCE_CASES`, `dealArb` | The single analyzer; D-18 forbids new math |
| `@tran/core/format` | workspace | `usd`, `pct`, `ratio`, `pctTrim`, `rateLabel` | Existing display formatting, U+2212 minus |
| Vitest 5.1.2 + vitest-browser-svelte 3.1.0, Playwright 1.65.1, @axe-core/playwright, fast-check 4.11.0 | pinned | Tests | Existing conventions |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| shadcn slider | native `<input type="range">` | Not needed; headroom is not a constraint (route not gated, chunk 5.9 KB gz, lazy) |
| Bisection over `analyze()` | Closed-form algebra | Closed forms are not exact under cent rounding (see Solvers); would fork formulas against D-18 |
| Toast (svelte-sonner) | Inline undo status line | Sonner is not installed and a dependency is forbidden |

**Installation:** none. **Package legitimacy:** no external packages are recommended, so slopcheck does not apply.

## Package Legitimacy Audit

No new packages in this phase. Packages removed: none. Packages flagged `[SUS]`: none.

## Measured Budget (open question 3)

| Item | Value | Source |
|------|-------|--------|
| `/investor/analyze/` initial JS | **230.7 KB gz** (CSS 11.9 KB gz) | `initialJs()`/`initialCss()` from `scripts/assert-budget.mjs` run on `apps/web/build` (built 2026-12-10 18:22; HEAD is 8b8de7f, the build predates Phase 23's last commits only slightly) [VERIFIED] |
| `/investor/` | 201.9 KB gz | same |
| `/tools/` (a gated route, for reference) | 51.1 KB gz of 60 | same |
| Slider chunk (`chunks/CaKZ5p75.js`, bits-ui slider + helpers) | 5.9 KB gz (20.8 KB raw) | gzip -9 of the built file [VERIFIED] |
| Slider in the analyze initial closure today? | No: walked the static-import closure of node 21 (the route node), 70 files, chunk absent | [VERIFIED] |

Interpretation for the plan: there is no 60 KB gate on this route (HARD list in assert-budget.mjs is tools/, for-*, feedback/, trust/, extension/). Task 1 should still record before/after with the same script so the roadmap note is honoured and the figure goes into the SUMMARY. Expect after = before when the slider and panel are lazy (panel collapsed by default; import on first open). If the panel is statically imported, expect roughly +6 KB slider + panel code. Recommendation: lazy `import()` of the slider on first open, once-only guard and `.catch` copied from AffordabilityResult (the number boxes stay usable if the import fails). `pnpm budget:assert` needs `build:root` and `build:configured` first (minutes) and does not print this route, so the plan should call `initialJs`/`initialCss` directly in a small node snippet or extend nothing (no gate change is in scope).

## Architecture Patterns

### System Architecture Diagram

```
form (strings, AnalyzerPageState.form)
   | parseForm()
   v
parsed.inputs (DealInputs, "baseline")  ----------------------------> analyze() --> s.analysis  (ResultsPanel, autosave, snapshot, save, memo: UNCHANGED)
   |
   |   SensitivityState (separate class, never referenced by draft()/snapshot/dealSnapshot/save)
   |     overrides: { rentCents?, rateMilli?, vacancyBps? }  each tagged with the baseline value it was made against
   |     effective = override if tag === current baseline else null   (D-12, no effect)
   v
applySensitivity(baselineInputs, effective) --> adjusted DealInputs --> analyze() --> whatIf analysis
   |                                                      |
   |                                                      +--> SensitivityPanel: 4 rows (cash flow, cap rate, CoC, DSCR) Saved | What if | Difference
   +--> breakEvens(adjusted inputs)  [integer bisection, calls analyze()]
                                         --> 4 readouts (rent@CF=0, vacancy@CF=0, rate@CF=0, rent@DSCR=1) or a reason

Apply to deal: writes rent / rate / vacancy strings into s.form (and markEdited(sources,'rent')),
               then overrides cleared; the existing autosave effect runs as for any edit; Undo restores the three strings.
```

### Recommended Project Structure
```
packages/core/src/finance/
  sensitivity.ts            # applySensitivity, levers/bounds, breakEvens (pure)
  sensitivity.test.ts       # centre equality (9 cases + fast-check), solver crossing properties
  index.ts                  # add: export * from './sensitivity.js'
apps/web/src/lib/features/investor/analyzer/
  sensitivity-state.svelte.ts       # SensitivityState class (overrides, tagging, apply/undo helpers)
  sensitivity-state.svelte.test.ts  # node project
  SensitivityPanel.svelte           # <details> disclosure, rows, readouts, Apply, undo line
  SensitivityLever.svelte           # one slider + number box + delta label (lazy slider)
  SensitivityPanel.browser.test.ts
apps/web/tests/e2e/investor/sensitivity.spec.ts
```

### Open question 1: internal units (recommendation)

Store **absolute integers**, not whole-percent offsets. The slider position is derived from the absolute value, so typed exact values and the 1%/0.25/1-point grid coexist.

| Lever | Internal unit | Into `DealInputs` | Slider (index space) |
|-------|---------------|-------------------|----------------------|
| Rent | `rentCents` (integer cents) | `rentCents` directly | `i` in [-20, 20], value = `base + mulBps(base, i*100)` (half away from zero, exact) |
| Rate | `rateMilli` (integer thousandths of a point, e.g. 6750 = 6.75%) | `annualRatePct = rateMilli / 1000` | `i` steps of 250 milli: value = `baseMilli + i*250`; lower index clipped so value >= 0, upper so value <= 25000 |
| Vacancy | `vacancyBps` (integer basis points) | the `kind:'vacancy'` pct line's `bps` | `i` steps of 100 bps: value = `baseBps + i*100`, index range clipped to [0, 10000] |

Why this is drift-free:
- **Rate:** `parseRateInput` returns `thousandths / 1000`, one correctly rounded IEEE division. `rateMilli / 1000` for the same integer gives the identical double, so a rate produced by the sensitivity layer equals a rate parsed from the same text. Baseline to milli is `Math.round(annualRatePct * 1000)`. The baseline never goes through this path when its override is null (see below), so a baseline with more than 3 decimals (not producible by the form) cannot break centre equality. Hundredths (basis points) are NOT enough: a baseline 7.125% needs thousandths. [VERIFIED: parse.ts parseRateInput; rate field allows 3 decimals]
- **Rent:** parse typed text with `parseMoneyInput` (integer string math, no float).
- **Vacancy:** parse typed text with `parsePercentInput` (basis points).
- **Grid anchored at the baseline** (index 0 = baseline) so the centre is always on the grid even for baselines like 6.875% or 5.5% vacancy, and the slider works in plain integer index space (`min`, `max`, `step=1`), avoiding float step arithmetic in bits-ui.
- **Typed value off-grid:** thumb index = `clamp(round((value - base) / stepValue))`; the stored override stays the exact typed value (D-05). Bounds for typing/pull-back: rent `[base + mulBps(base,-2000), base + mulBps(base,2000)]`, rate `[max(0, b-3000), min(25000, b+3000)]` milli, vacancy `[max(0, b-1000), min(10000, b+1000)]` bps. Pulled-back values show the short note.
- **Nullable overrides (the key design choice):** a lever with override `null` leaves `DealInputs` untouched; an override equal to the baseline is normalised to `null`. So "sliders at centre" calls `analyze()` on the same inputs as the saved deal and equality is exact, trivially, for any deal including all nine reference cases. Reset sets all three to `null`.
- **Rent baseline 0** (or blank): rent slider range collapses to a single point; disable it with a reason ("Enter a monthly rent to test it").

**How the vacancy line is modelled** (verified in analyze.ts, expenses.ts, defaults.ts): vacancy is a percent of **GSI** (rent + other income), `vacancyMonthly = sum of lineMonthlyCents(line)` over lines with `kind === 'vacancy'`, `EGI = GSI - vacancy`, and management is a percent of EGI. The default form always has exactly one such line (`id: 'vacancy'`, default 500 bps); `validateDealInputs` requires it and custom lines have `kind: 'custom'`, so there cannot be two. The line can be `unit: 'pct'` (bps, blank = null counts as 0) or `unit: 'usd'` (fixed monthly cents, switchable through the unit toggle). Rules for the plan:
- `unit: 'pct'`, bps number or null: lever enabled; null baseline counts as 0 bps (range 0..10 points).
- `unit: 'usd'`: lever **disabled** with the reason "Vacancy is entered as a dollar amount" (a percent lever cannot move a fixed-dollar line without silently changing its unit). This is the real "no vacancy line" case, since the line itself always exists; if `inputs.expenses` has no vacancy-kind line (only possible from hand-built inputs), also disabled.
- The vacancy break-even needs the same condition; otherwise show the reason.
- `applySensitivity` must map over `expenses` and replace only the `kind === 'vacancy' && unit === 'pct'` line, leaving ids and order unchanged.

**Disabled states (D-19)** to implement and test: rate lever disabled when `financing.kind === 'cash'`, when `annualRatePct === null`, and also when `loanCents === 0` (100% down on a mortgage deal; the rate has no effect, an addition D-19 does not list but is consistent with its intent); vacancy as above; rent when baseline rent is 0.

### Open question 2: break-even solvers (recommendation: integer bisection over `analyze()`, no closed form)

Why not closed form. Monthly cash flow is `EGI - mgmt - sum(mulBps(rent, b_i)) - usdLines - P&I`, where each percent line is rounded to a cent separately (`mulBps`, half away from zero), vacancy is rounded off GSI, management off the rounded EGI, and `P&I` is rounded once from a float formula. A closed-form linear solve returns a float rent that is off from the cent-exact crossing by several cents and can disagree with `analyze()` at the displayed number. Bisection on the real function has no such gap and cannot fork the formulas (D-18).

Common definition ("crossing"): the search maintains `g(lo) = false` and `g(hi) = true` (or the mirror) over integers and halves until `hi - lo = 1`. The result is an adjacent pair, so the returned value `x` always satisfies `g(x)` and `!g(x - 1)` (or the mirror) even if `g` has 1-cent wobbles.

| Readout | Unknown (integer) | Predicate `g` | Search bounds | Monotone? | Reported value |
|---------|-------------------|---------------|---------------|-----------|----------------|
| Rent at cash flow 0 | rent cents | `cashFlowMonthly >= 0` (needs non-null) | `[0, MAX_CENTS - otherIncomeCents]` (keeps GSI <= MAX_CENTS so `mulBps` stays exact) | Nearly: NOI can dip 1 cent between adjacent rent cents (EGI +0, a percent line +1), so the crossing is exact and adjacent but not guaranteed global-smallest to the cent. Only matters within a few cents. | smallest crossing rent, shown **rounded up to whole dollars** so `analyze()` at the shown rent has cash flow >= 0 (D-15 example "$1,210") |
| Vacancy at cash flow 0 | vacancy bps, 0..10000 | `cashFlowMonthly >= 0` | `[0, 10000]` | Yes, exactly: EGI is nonincreasing in vacancy and `E - mulBps(E, m)` is nondecreasing in E for m <= 10000 | **largest** bps with cash flow >= 0, shown with `pctTrim` (e.g. "12.34%") |
| Rate at cash flow 0 | rate milli, 0..25000 | `cashFlowMonthly >= 0` | `[0, 25000]` (matches `validateDealInputs` MAX_RATE_PCT and `parseRateInput` max) | Yes (payment nondecreasing in rate; a 1-ulp float tie cannot break the adjacent-crossing invariant) | **largest** milli with cash flow >= 0, shown with `rateLabel` |
| Rent at DSCR 1.0 | rent cents | `noiMonthly >= paymentMonthly` (integer compare, not a float `dscr >= 1`) and `paymentMonthly > 0` | same as rent | same as rent | same rounding as rent |

Ranges are 15 iterations for vacancy/rate and about 34 for rent, so one recompute is roughly 100 calls of a cheap pure function. Compute break-evens only when the panel is open, via `$derived` from integer state.

No-solution cases and their reasons (D-15; numbers, not verdicts; exact copy is Claude's discretion, shapes below):

| Case | Detection | Reason shape |
|------|-----------|--------------|
| Rent: positive even at $0 rent | `g(0)` true | "Cash flow is not below zero even at $0 rent" (show break-even `$0`) |
| Rent: never reaches zero | `g(hi)` false | "No break-even: cash flow stays below zero at any rent" (happens when percent lines absorb the whole increase) |
| Vacancy: negative at 0% | `g(0)` false | "No break-even: cash flow is below zero even with no vacancy" |
| Vacancy: positive at 100% | `g(10000)` true | "No break-even: cash flow stays at or above zero at any vacancy" |
| Rate: positive at 25% | `g(25000)` true | "No break-even: cash flow stays positive at any rate up to 25%" |
| Rate: negative at 0% | `g(0)` false | "No break-even: cash flow is below zero even at a 0% rate" |
| No loan (cash, or `loanCents === 0`) | financing cash / loan 0 | rate and DSCR readouts: "No loan, so no rate" / "No loan, so no DSCR". Rent and vacancy break-evens still work (cash flow = NOI). |
| Rate blank on a mortgage with a loan | `annualRatePct === null` | rent, vacancy and DSCR readouts: "Needs interest rate". The **rate** readout is still computable (it does not depend on the baseline rate) and should be shown. |
| Vacancy line is a dollar line | see above | vacancy readout: "Vacancy is a dollar amount" |
| Form not ready (price or rent blank/invalid) | `parsed.inputs === null` | whole panel shows an empty state, no readouts |

Each readout holds the other two levers at their **what-if** values (D-14): call `breakEvens(adjustedInputs)`, where the solved lever is simply overwritten during the search.

Required property tests (fast-check, `dealArb` plus a cap on percent lines like the existing `capPercentLines` helper in properties.test.ts, because per-cent monotonicity is not guaranteed when percent lines exceed about 100%): for rent, `g(x)` and (`x === 0` or `!g(x-1)`); for vacancy and rate, `g(x)` and `!g(x+1)`; `ceilDollar(rentBreakEven)` still satisfies `g`; and rent@DSCR=1 equals rent@CF=0 whenever there is a loan (this documents the identity so a later change to either formula fails loudly).

### Open question 4: seams for D-17 (zero writes while dragging)

Everything that persists or leaks reads **only** `AnalyzerPageState.form` (and `sources`/`estimates`). Verified seams:
- `s.snapshot = dealSnapshot(this.form)` and `s.unsaved` compare snapshots: they derive from `form` only. [VERIFIED: analyzer-page.svelte.ts, deal-data.ts]
- `s.draft()` builds `{ dealId, form, sources, savedSnapshot, estimates }` from `$state.snapshot`; `startAutosave`'s single `$effect` calls `saver.schedule(this.draft())`; the effect tracks only those fields. [VERIFIED]
- `save()` in `AnalyzerPage.svelte` uses `formToDealData($state.snapshot(s.form), $state.snapshot(s.sources))`; nothing else is written to the `deals` table.
- Memo: the "Draft a memo" link (shown only when `!s.unsaved`) navigates to `investor/memo/?id=` which reads the **saved** deal from Dexie, so it cannot see slider state. Print is the memo printout (`MemoPage`/`MemoPrintout`), same source. The analyzer page has no print path of its own.
- Therefore the invariant is structural: `SensitivityState` must be a separate object that nothing in `form`, `draft()`, `dealSnapshot`, `formToDealData` or `startAutosave` references, and it must never be assigned onto `s.form`. Reset on `load/openDeal/reset/loadDraft`: add `s.sensitivity.reset()` calls inside `AnalyzerPageState.load()` (covers sample, clear, restore, open) or construct the state on the page-state class and clear it there; the tagging scheme below also self-heals when baselines change.

How to prove it:
1. **Node unit test** (`analyzer-page.svelte.test.ts` analog): with a ready form, record `s.snapshot`, `JSON.stringify(s.draft())`, `s.unsaved`, `s.analysis`; move all three overrides; assert all four are identical (deep equal) afterwards and that `AnalyzerPageState` source does not import the sensitivity module's state. Note that the node project uses Svelte's server build, so `$effect` does not run there; the existing test comment says autosave is proven in E2E.
2. **Browser/E2E zero-writes test** (`sensitivity.spec.ts`, modelled on `the working draft survives a reload` in analyze.spec.ts and the `indexedDB.open('tran')` reads in `tests/e2e/helpers/data.ts`): load the sample, wait for the autosave (500 ms delay) to settle, read the draft row's `updatedAt` from Dexie (`tran` DB, the drafts store), press ArrowRight on each slider several times and type in each number box, wait more than 1 s, re-read `updatedAt`, assert unchanged, assert no "Unsaved changes" badge, and assert the Dexie `deals` row (if saved) is unchanged. Optionally wrap `IDBObjectStore.prototype.put/add/delete` with a counter via `page.addInitScript` for a literal "zero writes" assertion.
3. **Mutation test**: temporarily make `draft()` (or `dealSnapshot`) include the overrides, or write an override into `s.form`; the unit assertion and the E2E must fail. Record the mutation in the plan as an explicit task step.

### Open question 5: Apply to deal and Undo

Form shapes (all verified in form-model.ts): `rent` is a money string (`centsToText(cents)` gives "1,950" or "1,234.56"); `rate` is the string `String(annualRatePct)` as `inputsToForm` writes it, so `String(rateMilli / 1000)` ("6.75", "7"); vacancy is the `ExpenseLineForm` with `kind === 'vacancy'`, `unit: 'pct'`, `amount` = `bpsToText(bps)` ("7", "5.5"). Round-trip property to test: `parseForm(applyToForm(form, ov)).inputs` deep-equals `applySensitivity(parseForm(form).inputs, ov)` for the nine reference deals' forms (via `inputsToForm`) and random deals, which proves "the deal ends up equal to the What if column" (D-11).

Apply steps (one synchronous batch, then `announce()`):
1. Snapshot the previous three field strings and `s.sources` (plain copies).
2. Write only moved levers: `s.form.rent`, `s.form.rate`, vacancy line `amount`.
3. If rent changed: `s.sources = markEdited(s.sources, 'rent')` (programmatic writes do not fire the form `oninput` that normally flips the FieldSource chip to "Edited by you"). Vacancy and rate have no chip.
4. Clear all overrides (the baseline just moved to them). The form is now `unsaved` for an open deal and autosave schedules a draft write after 500 ms exactly as for a typed edit (D-10). No special-casing needed; the draft is a working draft, not a saved deal.
5. Show the undo line: "Applied. Rent $1,850 is now $1,950." with an Undo button.

Undo: restore the three strings and `sources`, only for fields that still equal what Apply wrote (so an intervening manual edit is never clobbered); clear the undo line on the next form edit (the form's existing `oninput` handler is the hook), on load/reset, or when replaced by the next Apply. Autosave simply runs again. The sliders return to centre after Undo (restoring the previous what-if positions is optional polish, skip it). Apply is disabled when no lever is moved.

Undo UI: use the pattern of `features/agent/ui/UndoStatus.svelte` (persistent `<p tabindex="-1" data-undo-status>` with a 44px Undo button and `CircleCheck`); do not import across portals (ESLint `no-restricted-imports` boundaries, eslint.config.js lines ~221-313), copy the ~20 lines into `features/investor/analyzer/`. Move focus to nothing; announce through `announce()`.

### Open question 6: D-12, detecting a baseline edit without an effect loop

Mechanism (recommended, effect-free, node-testable): each override stores the **baseline value it was created against**: `{ value, base }`. The effective override is `ov && ov.base === currentBaseline ? ov.value : null`, where `currentBaseline` is a primitive `$derived` of the parsed form (`rentCents`, `annualRatePct` milli, vacancy bps). Edits to any other field leave those primitives unchanged, so the overrides stay (and the two columns recompute because `parsed.inputs` changed). Edits to rent, rate or vacancy change exactly one primitive and that lever silently returns to the new baseline. No `$effect`, therefore no loop, and it also covers programmatic changes (autofill rent estimate, financing switch, unit toggle, sample load, restore).

Residual: if the investor edits rent 2000 -> 2100 -> 2000, the old override tag matches again and the old what-if would reappear. Close it with the existing form-level handler: in `AnalyzerPage.svelte`'s `onFormInput` (already mapping `e.target.id`), call `sens.clearFor(id)` for ids `rent`, `rate`, `expense-vacancy-amount`. That is an event handler, not an effect.

Precedent and honest citation: `AffordabilityCalculator.svelte` resets the tried rent with `const high = $derived(result?.high ?? null); $effect(() => { void high; tried = null; })`: a **primitive** `$derived` only notifies dependents when its value changes, so unrelated edits leave the slider alone. Commit `e88d511` itself is the **once-only slider import guard** (`sliderRequested` plus `.catch`) in `AffordabilityResult.svelte`, with a browser test for a rejecting import; STATE.md line 850 records that guard as "not mutation-proven" (open test gap). The new lazy import in this phase should copy that guard, and the plan can close the carried gap cheaply by mutation-testing both guards in the same plan. If the planner prefers the effect form, it must be the primitive-derived version above and it needs a browser test (effects do not run in the node project).

Mutation tests that prove the D-12 guard:
- Mutation A: replace the per-lever primitive baseline with the whole `parsed.inputs` object (or `s.analysis`) in the tag comparison. Expected: editing an unrelated field (for example `s.form.name` or the tax line) clears the overrides, so "edits to other fields keep the what-if" fails.
- Mutation B: drop the tag comparison. Expected: editing rent leaves the rent override in place, so "that one slider returns to the new baseline" fails.
- Both are unit tests on `SensitivityState` driven by assigning `s.form.*` strings; they run in the node project because no effect is involved.
- Mutation C (once-only import): remove `sliderRequested`; the browser test asserts the dynamic import is attempted exactly once across several open/close toggles (use `vi.fn` in a `vi.mock` factory counter, or a count of module evaluations).

### Open question 7: test conventions and closest analogs

| Layer | Project / lane | Analog to copy | Notes |
|-------|----------------|----------------|-------|
| Core unit + property | `packages/core` node project, `src/**/*.test.ts` | `reference-cases.test.ts`, `properties.test.ts` (500 runs, `capPercentLines`), `arbitraries.ts` (`dealArb`, test-only, not exported from the barrel) | New file `sensitivity.test.ts` |
| Web state unit | `apps/web` node project (Svelte server build, `$effect` does not run) | `analyzer-page.svelte.test.ts` (uses `REFERENCE_CASES`, `sampleDealCopy`) | Assert structural isolation + D-12 mutation guards here |
| Web SSR render | node project | `results.ssr.test.ts`, `inputs.ssr.test.ts` | Optional static-markup checks of the panel copy |
| Component browser | `apps/web/vitest.browser.config.ts`, `src/**/*.browser.test.ts`, vitest-browser-svelte | `AffordabilityResult.browser.test.ts` (rejecting dynamic import, `page.getByRole('slider')`), `ExpenseLines.browser.test.ts` (harness component, `axeViolations` from `#lib/testing/axe.ts`) | |
| E2E + axe | Playwright, `apps/web/tests/e2e/investor/*.spec.ts` | `analyze.spec.ts` (`openAnalyzer`, `trySample`, `[data-metric="cashFlow"]`, draft survives reload), `renter-affordability.spec.ts` (slider role/name, `aria-valuetext`, ArrowRight +$25, axe with slider focused), helpers `expectNoAxeViolations`, `expectNoHorizontalScroll`, `INVESTOR_TEST_OPTIONS` | Runs root and sub projects through the no-network harness |

Gotchas (CLAUDE.md STACK + project memory): Vitest 5 `toHaveTextContent` is exact (use `toMatchTextContent` for contains); `render()` must be awaited; every project sets `maxWorkers`; never set `VITEST_MAX_WORKERS` (config throws); E2E should run one project at a time with `--workers=2` (project memory); plain `pnpm`; run GSD from inside the repo; `pnpm ui:guard` enforces token-only classes (no raw colours, use `text-label`, `text-muted-foreground`, `bg-surface`, etc., and add `touch-manipulation`/`cursor-pointer` the way sibling components do); `pnpm banned` checks Fair Housing and advice wording; the app is light-theme only.

### Open question 8: accessibility of the paired slider and number box

bits-ui 2.22 slider: the thumb carries `role="slider"` with `aria-valuenow/min/max` owned by the primitive; `thumbProps` passes `aria-labelledby`, `aria-describedby`, `aria-valuetext` to the thumb (see the shadcn wrapper's `ThumbAria`); the Root accepts `onValueChange` (fires while dragging) and `onValueCommit` (fires on pointer release and after a key press), `disabled`, `step`, `min`, `max`. [VERIFIED: bits-ui dist/bits/slider/types.d.ts and the local slider.svelte wrapper]

Recommended pattern (extends the AffordabilityResult one):
- **Index space.** Slider `min/max/step` are integer indexes (see units); `value` bound via `bind:value={() => index, (v) => setByIndex(v)}` so the slider never holds float values and no `$effect` syncs it with the text.
- **Labels.** Visible `<label>` for each number box through the existing `MoneyInput`/`PercentInput` (`NumericField`: `<label for>` with sr-only unit, validate on blur). The slider thumb uses `aria-labelledby` pointing to a visible lever heading ("Rent", "Interest rate", "Vacancy"). Do not duplicate the label as `aria-label`.
- **`aria-valuetext`** with units and the change, built from the same formatters as the display: `"$1,950 a month, 5% above the saved rent"`, `"6.75%, 0.75 points above the saved rate"`, `"7%, 2 points above the saved vacancy"`, and `"at the saved value"` at centre. Also link `aria-describedby` to the delta label.
- **Announce on settle, not while dragging.** Use `onValueCommit` (and the number box blur) to call `announce()` once with the new cash flow, in the style of `AffordabilityCalculator`'s 1 s settle (`announce(message)` clears and re-sets the polite region). Do not make the results panel a live region (ResultsPanel's own header comment says it is deliberately not one).
- **Number box edit model without an effect:** local `text = $state<string | null>(null)`; displayed value is `text ?? formatted(override ?? baseline)`; `bind:value={() => text ?? shown, (v) => (text = v)}`; on blur (NumericField's `onvalidate`) parse, clamp (with the short pull-back note, `aria-live` via the shared announcer plus visible text under the box), set the override, then `text = null`. Typing does not change results until blur/Enter, which keeps announcements and recomputes low.
- **Target size and layout.** The wrapper already gives an `h-11` (44 px) root and a `size-11` thumb hit area, above WCAG 2.5.8's 24 px. At 375 px stack the slider above its number box and delta label (one column), and render the comparison as a 3-column table (metric | Saved deal | What if) with the difference as small text under the What-if value (the sidebar column is 384 px on `lg` and full-width below; a 4-column table does not fit 343 px). Use `<table>` with `<th scope>` headers or a labelled `<dl>`; differences are text like "+$45 a month" / "−0.4 points" using `usd`/`pct`/`ratio` formatters (U+2212 minus), never colour alone.
- **Disclosure.** Use a native `<details><summary>` (no dependency, keyboard and screen-reader native) for D-08, and trigger the once-only slider `import()` from its `ontoggle`. The summary needs a 44 px minimum height and a visible focus ring like the other controls.
- **Disabled levers.** Show the reason as visible helper text linked by `aria-describedby`; the slider uses `disabled` (the wrapper dims it via `data-disabled`), the number box is `readonly` or omitted per the planner's choice, but the reason must stay visible.
- **Axe.** Run `expectNoAxeViolations` with the panel open at desktop and at 375 px, with a slider focused, in the empty state and the disabled states.

### Anti-Patterns to Avoid
- **Float slider values** (`parseFloat`, `* 0.01`, a second `monthlyPayment`): breaks centre equality (PITFALLS Pitfall 4). Use the integer units above.
- **Writing overrides into `s.form`** or into anything `draft()`/`dealSnapshot` reads (leaks into autosave and "Unsaved changes").
- **`$effect` that watches `s.form` or `s.analysis`** to reset sliders: a whole-object dependency resets on every keystroke; use the per-lever primitives.
- **Closed-form break-evens**: forks the maths and disagrees with `analyze()` by cents.
- **Importing `features/agent/*`** from the investor portal (lint boundary).
- **Statically importing the slider** into the analyzer route (keeps 5.9 KB gz off the initial path).
- **A float `dscr >= 1` predicate** for the DSCR break-even: use the integer compare `noiMonthly >= paymentMonthly`.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Deal maths | A second cash-flow/payment formula | `analyze()` called on adjusted inputs | D-18; the nine reference cases pin it |
| Money/percent text parsing | `parseFloat` | `parseMoneyInput`, `parsePercentInput`, `parseRateInput`, `centsToText`, `bpsToText`, `formatOnBlur` | Integer string maths, existing error codes |
| Percent of cents rounding | `Math.round(c * pct / 100)` | `mulBps` | Half-away-from-zero, exact up to MAX_CENTS |
| Number boxes | New inputs | `MoneyInput` / `PercentInput` (`NumericField`) | Label/unit/validation conventions, ui:guard compliance |
| Slider | Native range or custom | `#lib/components/ui/slider` (bits-ui) | Installed, restyled, a11y |
| Formatting | `toLocaleString` | `usd`, `pct`, `ratio`, `pctTrim`, `rateLabel` | Consistent U+2212 and rounding |
| Polite announcements | New live region | `announce()` from `#lib/components/a11y/announcer.svelte.js` (also re-exported by platform-ui) | Single shared region |
| Undo | A timer toast | Inline `UndoStatus`-style line | No sonner dependency |

**Key insight:** this phase adds no maths. Every number on screen is `analyze()` output or an integer lever; the only new logic is override bookkeeping and integer search.

## Runtime State Inventory

Not a rename/refactor/migration phase. Omitted.

## Common Pitfalls

### Pitfall 1: Centre drift from float levers
**What goes wrong:** the "what if" column differs from "saved" by a cent at the centre. **Why:** rate or rent routed through float arithmetic or re-derived from a percent offset. **Avoid:** nullable absolute integer overrides, identity at centre. **Detect:** the nine-reference-case equality test and a fast-check property that `applySensitivity(inputs, {})` and an override equal to the baseline both `toEqual` the baseline `analyze()` result.

### Pitfall 2: Autosave or "Unsaved changes" firing while dragging
**What goes wrong:** Dexie write storm, badge flickers. **Why:** state placed on the form or draft. **Avoid:** separate class, never referenced by `draft()`/`dealSnapshot`. **Detect:** the E2E `updatedAt` assertion and the node snapshot-equality test.

### Pitfall 3: Reset effect that fires on every keystroke (D-12)
**What goes wrong:** typing in the tax line resets all sliders. **Why:** an effect or tag keyed on a whole object. **Avoid:** per-lever primitive baselines. **Detect:** Mutation A above.

### Pitfall 4: Non-monotone rent search
**What goes wrong:** bisection returns a rent a few cents above the true smallest, or a different value on adjacent runs. **Why:** per-cent rounding of several percent lines. **Avoid:** define the result as an adjacent crossing, show whole dollars rounded up, cap percent lines in the property test; do not claim global minimality. **Detect:** the crossing property test.

### Pitfall 5: Rate edge cases
**What goes wrong:** slider range below 0% or above 25%, or thumb off-grid when the baseline is near 0. **Avoid:** clip index range as specified; typed values pulled back to the clipped limits; `validateDealInputs` would reject >25%.

### Pitfall 6: Undo clobbering a later edit
**What goes wrong:** Undo overwrites a field the investor changed after Apply. **Avoid:** restore a field only if it still equals what Apply wrote.

### Pitfall 7: Panel affecting initial JS
**What goes wrong:** the slider and panel code lands in the analyze route's initial closure. **Avoid:** lazy `import()` on first open with the once-only/catch guard; before/after measurement in task 1.

### Pitfall 8: Stale baseline after autofill
**What goes wrong:** an Autofill rent estimate changes `form.rent` programmatically and the rent override stays. **Avoid:** baseline-tagged overrides (covered without relying on `oninput`).

## Code Examples

### applySensitivity (shape, core)
```typescript
// packages/core/src/finance/sensitivity.ts  (sketch; planner/executor finalises)
import type { DealInputs } from './types.js';

export interface Levers {
	rentCents?: number | null; // integer cents
	rateMilli?: number | null; // integer thousandths of a percentage point
	vacancyBps?: number | null; // integer basis points
}

export function applySensitivity(inputs: DealInputs, o: Levers): DealInputs {
	const rate =
		o.rateMilli != null && inputs.financing.kind === 'mortgage' && inputs.financing.annualRatePct !== null
			? o.rateMilli / 1000 // same expression parseRateInput uses
			: null;
	const hasVac = o.vacancyBps != null;
	if (o.rentCents == null && rate === null && !hasVac) return inputs; // centre: identity
	return {
		...inputs,
		rentCents: o.rentCents ?? inputs.rentCents,
		financing:
			rate !== null && inputs.financing.kind === 'mortgage'
				? { ...inputs.financing, annualRatePct: rate }
				: inputs.financing,
		expenses: hasVac
			? inputs.expenses.map((l) =>
					l.kind === 'vacancy' && l.unit === 'pct' ? { ...l, bps: o.vacancyBps! } : l
				)
			: inputs.expenses
	};
}
```

### Integer bisection (shape)
```typescript
/** Smallest x in [lo, hi] with g(x) true given g(lo) false and g(hi) true; returns an adjacent crossing. */
function crossUp(lo: number, hi: number, g: (x: number) => boolean): number {
	while (hi - lo > 1) {
		const mid = lo + Math.floor((hi - lo) / 2);
		if (g(mid)) hi = mid;
		else lo = mid;
	}
	return hi;
}
// rent: g = (r) => (analyze({ ...adj, rentCents: r }).cashFlowMonthly ?? -1) >= 0, search [0, MAX_CENTS - otherIncomeCents]
// vacancy/rate: mirror (largest x with g true), g true at low end, false at high end.
```

### Baseline-tagged effective override (shape, web)
```typescript
// sensitivity-state.svelte.ts: no $effect
type Tagged = { value: number; base: number } | null;
class SensitivityState {
	private rent: Tagged = $state(null); /* rate, vacancy likewise */
	effectiveRent = (base: number) => (this.rent && this.rent.base === base ? this.rent.value : null);
	setRent(value: number, base: number) { this.rent = value === base ? null : { value, base }; }
	reset() { this.rent = null; /* ... */ }
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Milestone sketch: whole-percent rent offsets | Absolute integer overrides with grid-anchored slider indexes | This research | Exact typed values (D-05) and exact centre (D-18) |
| Native range recommended in PITFALLS | Installed shadcn slider, lazy | Research conflict 1 | Measured: no budget problem |
| Toast with Undo | Inline persistent undo line | svelte-sonner absent | Honours "no new dependency" |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | The owner accepts a persistent inline undo line in place of a timed toast (sonner is not installed) | Summary, Q5 | Low: wording of D-10 only; a timed auto-dismiss can be added to the inline line |
| A2 | Showing the rent break-even rounded up to whole dollars is acceptable (D-15 example shows "$1,210") | Solvers | Low |
| A3 | Rate lever is also disabled when the loan balance is $0 on a mortgage deal (not listed in D-19) | Units | Low |
| A4 | Typed rate precision follows the form (3 decimals) rather than D-05's 0.01 | Units | Low: a stricter 2-decimal limit is a one-line change |
| A5 | Vacancy lever disabled for a dollar-entered vacancy line instead of converting the unit | Units | Medium: owner may prefer conversion |
| A6 | Exact "per-cent non-monotone" rent behaviour (wobbles of 1 cent) was reasoned from the rounding code, not executed | Solvers | Low: the adjacent-crossing definition holds regardless; property test proves it |

## Open Questions

1. **DSCR 1.0 break-even equals the cash-flow break-even rent**
   - Known: `cashFlow = NOI - P&I`, `dscr = NOI / P&I`, so the two rents are identical whenever a loan exists.
   - Unclear: whether the owner expected a different number (a lender threshold such as 1.20 is the deferred fifth readout).
   - Recommendation: build both readouts as INV-09 literally says, add one factual note ("DSCR 1.0 means income equals the loan payment, the same point as zero cash flow"), and tell the owner in the phase summary.
2. **Undo is an inline line, not a timed toast** (sonner not installed). Recommendation above; confirm with the owner only if they object to a persistent line.
3. **Roadmap budget note is moot.** The 60 KB gate does not apply to `/investor/analyze/` (230.7 KB gz measured, ungated). Recommendation: record before/after anyway; do not change `assert-budget.mjs`.
4. **`/investor/analyze/` JS at 230.7 KB gz** is large for a mobile first load but out of scope; flag only.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node + pnpm | tests, builds | yes | node (project pins 24), plain `pnpm` | - |
| Existing build `apps/web/build` | budget measurement | yes (2026-12-10) | - | rebuild with `pnpm build:root` |
| Playwright browsers | E2E/axe, browser tests | assumed installed (existing suites run) | 1.65.1 | - |

No external services; the phase makes zero network calls (lint-enforced `NET_GLOBALS`).

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 5.1.2 (core node, web node, web browser via vitest-browser-svelte 3.1.0), Playwright 1.65.1 + @axe-core/playwright, fast-check 4.11.0 |
| Config file | `vitest.config.ts` (projects), `apps/web/vitest.browser.config.ts`, `apps/web/playwright.config.*` |
| Quick run command | `pnpm vitest run packages/core/src/finance/sensitivity.test.ts apps/web/src/lib/features/investor/analyzer/sensitivity-state.svelte.test.ts` |
| Browser component command | `pnpm vitest run --project <web-browser project> apps/web/src/lib/features/investor/analyzer/SensitivityPanel.browser.test.ts` (confirm the project name in `apps/web/vitest.browser.config.ts`) |
| E2E command | `pnpm --filter web exec playwright test tests/e2e/investor/sensitivity.spec.ts --workers=2` (one project at a time) |
| Full suite command | `pnpm test:unit` then `pnpm test:e2e`; gates: `pnpm check && pnpm lint && pnpm banned && pnpm ui:guard` |

### Phase Requirements to Test Map
| Req ID / Criterion | Behavior | Test Type | Automated Command | File Exists? |
|--------------------|----------|-----------|-------------------|-------------|
| INV-07 / SC1 | Three levers each with slider + number box; baseline and adjusted four metrics with signed deltas side by side | component browser + E2E | `playwright test sensitivity.spec.ts -g "side by side"`, browser test of `SensitivityPanel` | Wave 0 |
| INV-07 | `applySensitivity` + `analyze()` give the expected what-if numbers (hand-checked on reference case A: rent +10%, rate +1 point, vacancy +2 points) | unit | `vitest run sensitivity.test.ts` | Wave 0 |
| INV-07 / D-05 | Typed in-range value used exactly (cents / thousandths); out-of-range pulled back with note; thumb at nearest grid index | unit + browser | `sensitivity-state.svelte.test.ts`, `SensitivityPanel.browser.test.ts` | Wave 0 |
| INV-08 / SC2, D-17 | Moving levers leaves `s.snapshot`, `draft()`, `unsaved`, `analysis` identical; Dexie draft `updatedAt` unchanged after >1 s; no "Unsaved changes"; memo link/saved deal untouched | unit + E2E | `sensitivity-state.svelte.test.ts`; `sensitivity.spec.ts -g "no writes"` | Wave 0 |
| INV-08 / D-10, D-11 | Apply writes rent/rate/vacancy strings, form parses to exactly the adjusted inputs, sources chip becomes "Edited by you", Undo restores only unchanged fields, autosave then runs | unit (round-trip) + E2E | `sensitivity-state.svelte.test.ts` round-trip; `sensitivity.spec.ts -g "apply"` | Wave 0 |
| INV-08 / SC3, D-18 | Reset returns sliders to centre and displayed results equal the saved result exactly; centre equality on all nine reference deals and on `dealArb` (fast-check) | unit + property + E2E | `sensitivity.test.ts`; `sensitivity.spec.ts -g "reset"` | Wave 0 |
| INV-08 / D-12 | Editing rent/rate/vacancy returns only that lever to the new baseline; editing any other field keeps the what-if (mutation A and B fail the tests) | unit | `sensitivity-state.svelte.test.ts` | Wave 0 |
| INV-08 / D-17 | Resets on load, open deal, form reset, sample | unit | same | Wave 0 |
| INV-09 / SC4, D-13..D-15 | Four readouts: adjacent-crossing properties for rent/vacancy/rate; DSCR rent equals cash-flow rent when a loan exists; each reason case (cash deal, no loan, blank rate, negative at 0%, positive at 25%, dollar vacancy); readouts follow the other levers (D-14) | unit + property + component | `sensitivity.test.ts`; browser test | Wave 0 |
| D-19 | Disabled levers with visible reasons (cash, blank rate, zero loan, dollar vacancy, zero rent) | component browser | `SensitivityPanel.browser.test.ts` | Wave 0 |
| D-16 | Initial JS of `/investor/analyze/` before/after recorded; slider chunk not in the initial closure; failed lazy import leaves number boxes working and raises no unhandled rejection; import attempted once | node script + browser test | task-1 measurement script; `SensitivityPanel.browser.test.ts` (copy `AffordabilityResult.browser.test.ts`) | Wave 0 |
| a11y (Q8) | `aria-valuetext` with units, labels, announce on commit only, 44 px thumb, 375 px no horizontal scroll, axe clean open/focused/disabled | E2E + axe | `sensitivity.spec.ts -g "a11y"` (`expectNoAxeViolations`, `expectNoHorizontalScroll`) | Wave 0 |
| D-20 | Banned-terms / ui:guard / light theme | gates | `pnpm banned && pnpm ui:guard` | existing |
| Perf (PITFALLS 5) | 1000 `applySensitivity + analyze + breakEvens` under a stated ceiling | serial-lane bench (optional) | `packages/core/vitest.serial.config.ts` lane | Wave 0 (optional) |

### Mutation tests to run and record (not green-suite-only)
1. D-12: swap the per-lever primitive for the whole inputs object (unrelated edit must NOT clear: test fails); remove the tag compare (rent edit must clear: test fails).
2. D-17: add overrides to `draft()` or `dealSnapshot` (snapshot/draft-equality and E2E must fail).
3. D-18: replace `rateMilli / 1000` with a float computation that differs, or apply a rounded offset at centre (nine-case equality must fail).
4. Once-only slider import: remove the guard (import-count test must fail).

### Sampling Rate
- **Per task commit:** the quick run command for files touched, plus `pnpm check` for Svelte type errors.
- **Per wave merge:** `pnpm test:unit`, `pnpm lint`, `pnpm banned`, `pnpm ui:guard`.
- **Phase gate:** full unit suite, `pnpm build:root`, the new E2E spec on root and sub projects with axe, `pnpm budget:assert` unchanged-green, and the recorded before/after JS figure.

### Wave 0 Gaps
- [ ] `packages/core/src/finance/sensitivity.ts` and `sensitivity.test.ts` (plus `index.ts` export)
- [ ] `apps/web/src/lib/features/investor/analyzer/sensitivity-state.svelte.ts` and its node test
- [ ] `SensitivityPanel.svelte`, `SensitivityLever.svelte`, `SensitivityPanel.browser.test.ts` (with a small harness if needed, like `testing/ExpenseLinesHarness.svelte`)
- [ ] `apps/web/tests/e2e/investor/sensitivity.spec.ts` (and an entry in the investor route registry only if one is required for new UI states; no new route)
- [ ] Baseline measurement script for task 1 (node snippet calling `initialJs`/`initialCss` from `scripts/assert-budget.mjs`)

## Security Domain

Applicable ASVS (client-only, no auth, no storage added, no network):

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V5 Input Validation | yes | Typed lever text goes through `parseMoneyInput` / `parsePercentInput` / `parseRateInput`, then clamping; results flow into `analyze()` only after `validateDealInputs`-compatible bounds (rate 0..25, bps 0..10000, cents <= MAX_CENTS). Solver bounds keep `mulBps` exact. |
| V2/V3/V4/V6 | no | No authentication, sessions, access control, or cryptography in scope |

| Threat | STRIDE | Mitigation |
|--------|--------|------------|
| Oversized or malformed typed numbers (NaN/Infinity into analyze) | Tampering | Existing parsers reject non-numeric/too precise/too large; clamp before storing; property test that every figure is finite |
| Slider values leaking into saved data/backups | Information disclosure | State kept outside form/draft/snapshot; E2E zero-write test |
| Copy implying advice | Reputation/compliance | `pnpm banned`; neutral phrasing, numbers not verdicts |

## Sources

### Primary (HIGH confidence, read in this session)
- `packages/core/src/finance/{analyze,types,expenses,money,cents,parse,amortization,defaults,reference-cases,reference-cases.test,arbitraries,properties.test,index}.ts`
- `apps/web/src/lib/features/investor/analyzer/{analyzer-page.svelte.ts,AnalyzerPage.svelte,AnalyzerForm.svelte,ResultsPanel.svelte,form-model.ts,deal-data.ts,draftRepo.ts,NumericField.svelte,MoneyInput.svelte,PercentInput.svelte,ExpenseLines.svelte,analyzer-page.svelte.test.ts,autofill.ts(markEdited)}`
- `apps/web/src/lib/components/ui/slider/{slider.svelte,index.ts}`, `node_modules/bits-ui` 2.22.0 slider types
- `apps/web/src/lib/features/shared/affordability/{AffordabilityCalculator,AffordabilityResult}.svelte` and `AffordabilityResult.browser.test.ts`; git `e88d511` (stat) and `3380681`
- `scripts/assert-budget.mjs` (and a live run of `initialJs`/`initialCss` on `apps/web/build`), root `package.json` scripts, `vitest.config.ts`
- `apps/web/src/lib/features/agent/ui/UndoStatus.svelte`, `apps/web/package.json` (no sonner), `eslint.config.js` boundaries
- `.planning/phases/24-.../24-CONTEXT.md`, `.planning/research/{SUMMARY,PITFALLS}.md`, `CLAUDE.md`, `tests/e2e/investor/analyze.spec.ts`, `tests/e2e/helpers/data.ts`

### Secondary / Tertiary
- None. No web sources were needed; this phase uses only in-repo code and the installed bits-ui.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH, nothing new, all verified in the repo
- Architecture (overrides, tagging, seams): HIGH, verified against the code paths
- Solvers: HIGH for vacancy and rate (monotone by construction), MEDIUM for rent (adjacent-crossing definition is sound; per-cent wobble reasoned not executed)
- Budget: HIGH, measured with the project's own oracle on the existing build
- Pitfalls: HIGH

**Research date:** 2026-12-11
**Valid until:** 2027-01-10 (code-derived; invalid if `analyze()` conventions or the form model change)
