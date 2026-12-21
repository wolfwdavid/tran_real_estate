---
phase: 28-investor-depth
reviewed: 2026-12-21
depth: standard
files_reviewed: 32
diff_base: 08b3184a
findings:
  critical: 1
  warning: 5
  info: 4
  total: 10
status: issues_found
---

# Phase 28: Code Review Report

Scope: the 32 source files changed since `08b3184a`. Large pre-existing files (AnalyzerPage.svelte, PortfolioPage.svelte, README.md, kit.options.js, assert-csp.mjs, banned-terms-rules.mjs, shared test and e2e files) were reviewed as diffs only. No tests were run by the reviewer.

## Summary

The core design holds up.

- **Grid maths:** the centre cell is `analyze(inputs)` exactly, because `applySensitivity` returns the same object when both levers sit at baseline. The saved row and column can never be dropped, because `leverBounds` never trims index 0. The grid only ever receives `s.parsed.inputs`, and only when `!s.unsaved`.
- **Safety checks:** no `{@html}`, no inline styles, no property data in the URL. The only URL flag is `?sample=1`. The hide state is local `$state`.
- **One real privacy gap:** "hide addresses" does not hide the unit label in the lease list (CR-01).
- **Test weaknesses:** several tests can pass vacuously, and the one test that should catch CR-01 never exercises it.

## Critical Issues

### CR-01: "Hide addresses" still prints the free-text unit label in the lease list

**File:** `apps/web/src/lib/features/investor/portfolio/summary-model.ts:62` (rendered by `LeaseEnds.svelte:44`)

**Issue:**
- `buildSummary` swaps only `propertyName` for the numbered label. `leaseItems` keeps `l.label`, and `LeaseEnds` prints `leaseRowName(propertyName, unitLabel)`, which gives "Property 3, <unit label>".
- The unit label is user-typed free text (`schema.ts:106`, `z.string()` with a max length only).
- An owner who enters "412 Oak St #2" as a unit label leaks the address on paper and in the PDF with the hide box ticked.
- The header comment claims "free-text fields beyond the label are never read", and this field is read.
- Every fixture and test uses "Unit N", so `summary-model.test.ts:46` and the e2e hide test cannot see it.

**Fix:** In hide mode, replace the unit label with a numbered one (or drop it), and add a test that seeds a unit label containing an address and asserts it is absent.

## Warnings

### WR-01: The SSR "hidden mode" test does not test hidden mode

**File:** `apps/web/src/lib/features/investor/portfolio/PortfolioSummary.ssr.test.ts:75-80`

**Issue:**
- It is named "hidden mode is off on first render" and only asserts the default state.
- `expect(out).not.toContain('checked')` is brittle: it passes if the attribute is never rendered and would fail on any other "checked" text.
- `not.toContain('{@html')` is vacuous on rendered HTML; it could only fail on a source scan.
- Nothing renders the component with hide on, so the wiring `bind:checked` to `buildSummary(..., hide)` is covered only by e2e.

**Fix:** Assert `<input ... checked` is absent with a precise regex; move the `{@html` check to a source-text test; add a browser test that clicks `#hide-addresses` and asserts the row headers and lease rows.

### WR-02: e2e "dropped rows" assertion passes when the grid is empty

**File:** `apps/web/tests/e2e/investor/sensitivity-grid.spec.ts:373`

**Issue:** `await expect(rowCount(page)).not.toHaveCount(9)` is true for 0 rows, 1 row or any other count. If the table failed to render, this line would still pass. The following `[data-grid-dropped]` check is the only real guard.

**Fix:** Use `toHaveCount(7)`, matching the unit test for a 1.0% rate, and assert exactly one `[data-grid-saved-cell]` exists.

### WR-03: A tautological class check, and a fragile PDF page count

**File:** `apps/web/tests/e2e/investor/portfolio-print.spec.ts:188, 195`

**Issue:**
- `totals.classList.contains('print-keep')` checks markup the component itself wrote, so it can never fail. The meaningful assertion is `totalsBreak === 'avoid'`.
- `Number(/\/Count\s+(\d+)/.exec(pdf)?.[1] ?? 0)` takes the first `/Count` in the PDF, which may not be the page-tree root. A missing match fails loudly; a wrong match would be silent.

**Fix:** Drop the class assertion. Take the maximum of all `/Count` matches, or count `/Type /Page\b` objects.

### WR-04: Re-mounting the table loses the scroll centring

**File:** `apps/web/src/lib/features/investor/analyzer/SensitivityGrid.svelte:75-87`

**Issue:** The `centred` flag is set once. If the user switches to a metric whose saved value is null and back, `{#if savedValue === null}` destroys and re-creates the table; `region` is rebound but `centred` is already true, so at 375px the saved column is left-scrolled instead of centred.

**Fix:** Track the element the centring was applied to (`centredFor !== region`) instead of a boolean.

### WR-05: Lazy-chunk e2e check relies on fixed waits

**File:** `apps/web/tests/e2e/investor/sensitivity-grid.spec.ts:112-124, 135, 212, 219`

**Issue:** `countGridChunk` pushes `r.text()` promises as responses arrive; the `0` assertions rely on `waitForTimeout(300/500)`. It also counts any JS response containing `data-grid-saved-cell`, so an inlined or duplicated chunk would give a confusing result. Flake or vacuity risks, not current failures.

**Fix:** For the "none yet" cases, assert on the request list for the chunk after `networkidle`; keep the body match as a secondary check.

## Info

### IN-01: Hard-coded "Print summary" label outside the copy module

**File:** `apps/web/src/lib/features/investor/portfolio/PortfolioPage.svelte` (about line 250)

The string is inline while other portfolio copy lives in `copy.ts` and is swept by the tone tests. `summary-copy.ts` must not be imported by the portfolio page (initial JS), so this belongs in `copy.ts` as `PRINT_SUMMARY`.

### IN-02: `h2` inside `<summary>`

**File:** `apps/web/src/lib/features/investor/analyzer/AnalyzerPage.svelte` (about line 740)

Several screen readers flatten heading semantics inside `<summary>`. The `aria-labelledby` link still names the region, but heading navigation will not find it. Optional.

### IN-03: Near-zero rents can give duplicate grid columns

**File:** `packages/core/src/finance/sensitivity-grid.ts:70-74`

Below roughly 20 cents of rent, several steps round to the same value, so columns repeat. Keys use `step`, so rendering is fine. Unlikely in practice; no fix needed.

### IN-04: Empty row header when both address and name are blank

**File:** `apps/web/src/lib/features/investor/portfolio/summary-model.ts:42-47`

In shown mode, a property with blank `address` and blank `name` renders an empty `th scope="row"`. Fall back to `propertyLabel(i + 1)` and add a test.

---

Not checked by the reviewer: test execution; `portfolio-view.ts`, `TotalsStrip.svelte` and `PrintReport.svelte` (out of scope); the build's CSP hash output.
