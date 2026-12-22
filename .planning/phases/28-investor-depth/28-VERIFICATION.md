---
phase: 28-investor-depth
verified: 2026-12-21T19:00:00Z
status: human_needed
score: 4/4 must-haves verified (code level); 5 human items outstanding
overrides_applied: 0
human_verification:
  - test: "Screen-reader pass of the rate-by-rent grid (NVDA/JAWS/VoiceOver)"
    expected: "Caption read, row/column headers announced with 'rate'/'rent', baseline announced in text, not-available cells read as words"
    why_human: "Manual-only by design"
  - test: "Print summary to paper/PDF in Chrome, Safari, Firefox"
    expected: "Dated header, totals, disclaimer, no property row split across pages, Sample banner on sample prints, hide-addresses output reads well ('Property N', 'Property N, Unit N')"
    why_human: "Manual-only by design; only Chromium PDF is automated"
  - test: "Grid next to sticky results column at 1024 px and wider"
    expected: "No overlap or clipping"
    why_human: "No test covers it"
  - test: "WR-04 phone width (375 px): switch to a metric with no figure (cash-on-cash n/a) and back"
    expected: "Saved column re-centred"
    why_human: "Fix untested (browser project loads no CSS)"
  - test: "Cash-on-cash not-available reason text on screen"
    expected: "Reads sensibly"
    why_human: "No test covers the reason text"
---

# Phase 28: Investor Depth Verification Report

**Goal:** An investor can see how a saved deal moves across rate and rent, and print a dated portfolio summary.
**Status:** human_needed. Code-level truths hold; manual items remain.
**Re-verification:** No (initial).

## Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Grid for saved deal, one metric at a time, baseline equals saved analysis | VERIFIED | `packages/core/src/finance/sensitivity-grid.ts`: centre cell is `analyze(applySensitivity(...))`, and `applySensitivity` returns the same inputs at step 0 (also stated in review). `SensitivityGrid.svelte` has a radio metric picker and reads `saved.analysis` from the saved-row/col. `AnalyzerPage.svelte` gates on `s.dealId` and `!unsaved` and passes only `s.parsed.inputs`. |
| 2 | Real table, caption, scoped headers, baseline marked in text, no best/rank | VERIFIED | `<table>` with `<caption>`, `th scope="col"`/`scope="row"`, "Saved" text in header and cell (`SAVED_WORD`, `SAVED_CELL`), scroll region with tabindex and label. Grep for best/rank/optimal/recommend in grid copy and component: no matches. Screen-reader reading itself is a human item. |
| 3 | Dated printable summary with totals, not-advice disclaimer, no row split | VERIFIED (automated part) | `routes/(print)/print/portfolio/+page.svelte` uses `PrintReport` with `disclaimer`, date (`documentTitle(now)`, `preparedAt`); `PortfolioSummary.svelte` has table plus `TotalsStrip`; `print.css` sets `tr, .print-keep { break-inside: avoid }`. Chromium PDF e2e exists (`portfolio-print.spec.ts`). Other browsers/paper: human. |
| 4 | Sample print carries "Sample data" banner | VERIFIED | `?sample=1` sets `sample`, passed to `PrintReport` (`sampleSentence`) and to `PortfolioSummary` (`SAMPLE_ROW` row in thead) and `TotalsStrip`. Sample rows built in memory only. |

**Score:** 4/4

## CR-01 closure (checked in code)

`summary-model.ts` now maps lease item `label` to `unitLabel(position)` ("Unit N") when `hide` is true, and `propertyName` to "Property N". Header comment updated. `LeaseEnds.svelte` prints only `propertyName` and `label` from the model, so the free-text unit label no longer reaches the DOM in hide mode. The remaining text the summary reads (address, name, unit label) is all replaced in hide mode; notes and expense names are not read. The print route puts no property data in title or URL. CR-01 is closed. Regression tests exist in `summary-model.test.ts`, `summary-copy.test.ts`, and the e2e hide test (e2e not re-run by me).

## Checks run by me

| Check | Result |
|-------|--------|
| `vitest run` portfolio dir + `sensitivity-grid.test.ts` + `grid-copy.test.ts` | 19 files, 237 tests passed |
| TBD/FIXME/XXX grep over phase files | none |
| Banned wording grep (best/rank) in grid and summary copy | none |

Not re-run (per instructions): builds, Playwright. The `sub` and `configured` Playwright projects and `build-sub`/`build-configured` were not re-run after the fix pass; the fix commits touched only summary-model/copy, SensitivityGrid.svelte (centring) and tests, so regression risk is low but unproven. Budget figures in 28-BUDGET-MEASURE.md predate the fix; the fixer measured root only (+1,141 B analyze, +1,609 B portfolio, under the 2,048 B ceiling).

## Requirements Coverage

| ID | Status | Evidence |
|----|--------|----------|
| INV-15 | SATISFIED | Truth 1 |
| INV-16 | SATISFIED in code; screen-reader pass human | Truth 2 |
| INV-17 | SATISFIED in code; paper print human | Truth 3 |
| INV-18 | SATISFIED | Truth 4 |

All four are marked Complete in REQUIREMENTS.md and map to Phase 28; no orphans.

## Anti-Patterns / Open review items

Info findings IN-01 to IN-04 not fixed (IN-04: empty row header if both address and name are blank): warning level, not blocking.

## Gaps Summary

No code gaps found. Status is human_needed because manual screen-reader, multi-browser print, and three untested visual/behaviour items remain; none are counted as passed.

_Verified: 2026-12-21 - Verifier: Claude (gsd-verifier)_
