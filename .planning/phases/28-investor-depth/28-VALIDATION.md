---
phase: 28
slug: investor-depth
status: complete
nyquist_compliant: true
wave_0_complete: true
created: 2026-12-21
---

# Phase 28 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.
> Source: `28-RESEARCH.md` section "Validation Architecture".

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 5.1.2 (projects `core`, `web`, `web-browser`, `scripts`), Playwright 1.65.1 (projects `root`, `sub`, `configured`), axe via `expectNoAxeViolations` |
| **Config file** | `vitest.config.ts`, `apps/web/playwright.config.ts`, `apps/web/vitest.browser.config.ts` |
| **Quick run command** | `pnpm exec vitest run --project core packages/core/src/finance/sensitivity-grid.test.ts` (or the unit file the task touches) |
| **Full suite command** | `pnpm test:unit`, then `pnpm build:root && pnpm --filter web exec playwright test --project=root --workers=2` (one Playwright project at a time) |
| **Estimated runtime** | quick ~15 seconds; full unit ~2 minutes; e2e per project several minutes |

The exact `--project` flag spelling for the root vitest config is assumed in research; confirm on first run (plan 28-01 Task 2).

---

## Sampling Rate

- **After every task commit:** the task's own automated command from the map below
- **After every plan wave:** `pnpm test:unit`, `pnpm check`, `pnpm lint`, `pnpm banned`, `pnpm ui:guard`
- **Phase gate (plan 28-06 Task 2):** `pnpm build:root`, `build:sub`, `build:configured`, `pnpm csp:assert`, `pnpm seo:assert`, `pnpm budget:assert`, then e2e per project one at a time with `--workers=2`; `pnpm audit:deps` is a pre-push step run outside the plans
- **Max feedback latency:** 120 seconds for unit sampling

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 28-01-01 | 01 | 1 | INV-15 | T-28-09 | before JS figures recorded, no script edited | measurement | `grep -c "investor/analyze/" .planning/phases/28-investor-depth/28-BUDGET-MEASURE.md` | ✅ | ✅ green |
| 28-01-02 | 01 | 1 | INV-15 | T-28-01, T-28-02, T-28-03 | pure fn, baseline cell equals analyze(inputs), bounds drop | core unit + mutation | `pnpm exec vitest run --project core packages/core/src/finance/sensitivity-grid.test.ts` | ✅ | ✅ green |
| 28-02-01 | 02 | 2 | INV-16 | T-28-05 | no advice or ranking wording | unit | `pnpm exec vitest run --project web apps/web/src/lib/features/investor/analyzer/grid-copy.test.ts` | ✅ | ✅ green |
| 28-02-02 | 02 | 2 | INV-15 / INV-16 | T-28-04, T-28-06 | static table, no role grid, saved cell by identity | browser component | `pnpm exec vitest run --project web-browser apps/web/src/lib/features/investor/analyzer/SensitivityGrid.browser.test.ts` | ✅ | ✅ green |
| 28-03-01 | 03 | 3 | INV-15 | T-28-07, T-28-09 | grid reads saved inputs only, lazy import | typecheck + lint | `pnpm check && pnpm lint` | ✅ | ✅ green |
| 28-03-02 | 03 | 3 | INV-15 / INV-16 | T-28-07, T-28-08 | no IndexedDB writes, 375 px, axe, saved cell equals Results | e2e | `pnpm --filter web exec playwright test --project=root --workers=2 tests/e2e/investor/sensitivity-grid.spec.ts` | ✅ | ✅ green |
| 28-03-03 | 03 | 3 | INV-15 | T-28-09 | no grid code in analyze initialJs() file set; interim analyze delta recorded, default ceiling 2,048 B gz (owner may change); not added to HARD | budget | `pnpm budget:assert` | ✅ | ✅ green |
| 28-04-01 | 04 | 4 | INV-17 | T-28-10, T-28-13 | hide-addresses removes name and address everywhere; synthetic fixture | web unit | `pnpm exec vitest run --project web apps/web/src/lib/features/investor/portfolio/summary-model.test.ts apps/web/src/lib/features/investor/portfolio/summary-copy.test.ts` | ✅ | ✅ green |
| 28-04-02 | 04 | 4 | INV-17 / INV-18 | T-28-10, T-28-11 | escaped text, sample row only for samples | SSR | `pnpm exec vitest run --project web apps/web/src/lib/features/investor/portfolio/PortfolioSummary.ssr.test.ts` | ✅ | ✅ green |
| 28-05-01 | 05 | 5 | INV-17 / INV-18 | T-28-14, T-28-16, T-28-18 | only ?sample=1 in URL, print on click only | typecheck + unit | `pnpm check && pnpm lint && pnpm exec vitest run --project web apps/web/src/lib/features/investor/portfolio` | ✅ | ✅ green |
| 28-05-02 | 05 | 5 | INV-17 / INV-18 | T-28-15, T-28-17 | route registered, noindex, CSP clean | unit + scripts | `pnpm exec vitest run --project web apps/web/src/lib/seo && pnpm exec vitest run --project scripts scripts/assert-csp.test.ts scripts/banned-terms.test.ts && pnpm banned` | ✅ | ✅ green |
| 28-06-01 | 06 | 6 | INV-17 / INV-18 | T-28-19, T-28-20, T-28-21, T-28-22 | no address in body, title or URL; break-inside guard; sample banner | e2e (print media) + mutation | `pnpm --filter web exec playwright test --project=root --workers=2 tests/e2e/investor/portfolio-print.spec.ts` | ✅ | ✅ green |
| 28-06-02 | 06 | 6 | all | all | validation map has real task IDs | doc | `grep -c "28-0[1-6]-0" .planning/phases/28-investor-depth/28-VALIDATION.md` | ✅ | ✅ green |
| 28-06-03 | 06 | 6 | all | T-28-09 and all | phase gate, final analyze and portfolio budget deltas (root and configured) at or under 2,048 B default ceiling, route-walk a11y | gate | `pnpm test:unit && pnpm check && pnpm lint && pnpm banned && pnpm ui:guard && pnpm csp:assert && pnpm seo:assert && pnpm budget:assert` | ✅ | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [x] `packages/core/src/finance/sensitivity-grid.test.ts` (28-01-02)
- [x] `grid-copy.test.ts`, `SensitivityGrid.browser.test.ts` (28-02)
- [x] `summary-model.test.ts`, `summary-copy.test.ts`, `PortfolioSummary.ssr.test.ts` (28-04)
- [x] `tests/e2e/investor/sensitivity-grid.spec.ts` (28-03-02), `tests/e2e/investor/portfolio-print.spec.ts` (28-06-01)
- [x] 25-property synthetic fixture `portfolio/fixtures/large-sample-portfolio.ts`, built by a function (28-04-01)
- [x] Mutation proof for the baseline guard (28-01-02, 28-03-02) and the page-break and hidden-address guards (28-06-01)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Grid reads correctly with a real screen reader | INV-16 | automated checks cover markup, not speech output | Open a saved deal, open the grid, read the table with NVDA or VoiceOver: caption, column and row headers, and the saved-cell text are announced. Record as DEFERRED until walked |
| Paper printout: no property row splits across pages | INV-17 | print engines differ from Chromium `page.pdf()` | Print the 25-property sample from Chrome, Safari and Firefox to PDF and check page breaks, repeated header, totals and disclaimer. Record as DEFERRED until walked |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 120s (unit sampling; the full unit run is 160 s)
- [x] `nyquist_compliant: true` set in frontmatter (plan 28-06 Task 2, after the gate is green)

**Approval:** gate green 2026-12-21 (plan 28-06). Manual-only rows above remain DEFERRED owner checks, not passes.
