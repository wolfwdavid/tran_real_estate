---
phase: 28-investor-depth
fixed_at: 2026-12-21
review_path: .planning/phases/28-investor-depth/28-REVIEW.md
iteration: 1
findings_in_scope: 6
fixed: 6
skipped: 0
status: all_fixed
---

# Phase 28: Code Review Fix Report

Scope: CR-01 and WR-01 to WR-05. Info findings left alone. Work ran on `main` in the project root (no worktree), one commit per finding.

## Fixed Issues

### CR-01: "Hide addresses" printed the free-text unit label

**Commit:** 6a2512c2
**Files:** `summary-model.ts`, `summary-copy.ts`, `summary-copy.test.ts`, `summary-model.test.ts`, `portfolio-print.spec.ts`
**Change:** In hide mode each lease item's unit label becomes `Unit N`, where N is the unit's position in its property (position was available from the view data). `unitLabel(n)` lives in `summary-copy.ts`; the hide helper text now mentions unit names; the header comment no longer claims the label is the only free text read. Shown mode is unchanged.
**Evidence:** The regression test was written first ("9 Larkspur Way #2" unit labels, `hide` true, string absent from `JSON.stringify(buildSummary(...))`) and failed before the fix (`expected ... not to contain 'Larkspur'`, the lease items carried the label), then passed. The e2e seed now uses an address-like unit label, the hide test adds "Larkspur" to the leak list (body and title, screen and print) and requires lease rows to match `Property N, Unit N`.
**Other free-text leak check:** Fields that reach the summary: property address and name (replaced), unit label (fixed here), `LeaseEnd` ids, dates and day counts (not free text), `updatedAt` as "Last entered" text, totals and counts. `notes`, expense line names and loan or value fields are not read by `buildSummary`, `PortfolioSummary.svelte`, `LeaseEnds.svelte`, `TotalsStrip.svelte` or the print route (title is `Portfolio summary - date`, URL carries only `?sample=1`). No further leak found.
**Status note:** logic change, so a human should confirm the numbering reads well on paper.

### WR-01: SSR hidden-mode test did not test hidden mode

**Commit:** a3d27f8f
**Change:** The SSR test now checks the `#hide-addresses` input is a checkbox with no `checked` attribute; the `{@html` check reads the source of `PortfolioSummary.svelte` and `LeaseEnds.svelte`. New `PortfolioSummary.browser.test.ts` ticks the box and asserts row headers are `Property N`, lease rows are `Property N, Unit N`, and "Secret" and "Larkspur" appear nowhere in body text; unticking restores the address.
**Evidence:** SSR file 8 passed; browser test 1 passed (real Chromium).

### WR-02: dropped-rows assertion passed on an empty grid

**Commit:** 8ba09e9c
**Change:** `toHaveCount(7)` (matches the unit test for a 1.0% rate) plus exactly one `[data-grid-saved-cell]`.
**Evidence:** Passed in the e2e run below.

### WR-03: tautological class check and fragile page count

**Commit:** c2291a53
**Change:** Removed the `print-keep` class assertion (the `breakInside === 'avoid'` check stays). Page count is the maximum of all `/Count` matches.
**Evidence:** Passed in the e2e run below.

### WR-04: scroll centring lost when the table is re-created

**Commit:** 6e5b51ad
**Change:** `SensitivityGrid.svelte` tracks `centredFor` (the element centred) instead of a boolean.
**Untested:** no test covers the metric-with-no-figure round trip at 375px (the browser test project loads no CSS, so there is no overflow to scroll). The existing e2e "initial scroll centres the saved column at 375" still passes. Logic change; a human should confirm it on a phone-width viewport.

### WR-05: fixed waits in the no-chunk assertions

**Commit:** 605ff793
**Change:** `waitForTimeout(300)` and `waitForTimeout(500)` in the "not saved" and "lazy chunk" tests replaced by `waitForLoadState('networkidle')`; the body match stays as the check. The two other fixed waits (900 and 1200 ms, in the "writes nothing" test) were not in the reviewed lines and were left alone.
**Evidence:** both tests pass.

## Verification (observed)

- `pnpm exec vitest run apps/web/src/lib/features/investor/portfolio`: 16 files, 206 tests passed (run after CR-01).
- SSR summary test: 8 passed. Browser test (`vitest.browser.config.ts`): 1 passed.
- `pnpm check`: 0 errors, 0 warnings (web 3360 files, extension 1067 files).
- `pnpm lint`: 0 errors, 1 warning in `apps/web/src/lib/ai/ui/GenerationPanel.svelte` (unused disable directive, not touched by this phase). Prettier clean.
- `pnpm banned`: passed (506 files).
- `pnpm build:root`: built. No server was listening on 4273-4276 before the e2e run.
- Playwright root, 2 workers, `portfolio-print.spec.ts` plus `sensitivity-grid.spec.ts`: 23 passed. After the WR-05 edit, the two affected tests were re-run: 2 passed.

## Initial JS (gz, root build, `measure-initial-js.mjs`)

| Page | Before | After | Delta |
| --- | --- | --- | --- |
| investor/analyze | 252,903 | 254,044 | +1,141 |
| investor/portfolio | 240,900 | 242,509 | +1,609 |

Both are under the +2,048 B ceiling. The portfolio page's eager files contain neither "Hide addresses" nor "Portfolio summary:", so the summary modules stay out of its graph. The `build-configured` figures the script also prints come from a stale build and were not rebuilt.

---

_Fixed: 2026-12-21_
_Fixer: gsd-code-fixer_
