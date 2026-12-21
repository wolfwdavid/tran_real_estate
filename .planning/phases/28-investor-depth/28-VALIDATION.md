---
phase: 28
slug: investor-depth
status: draft
nyquist_compliant: false
wave_0_complete: false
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

The exact `--project` flag spelling for the root vitest config is assumed in research; confirm on first run.

---

## Sampling Rate

- **After every task commit:** the relevant quick unit command from the map below
- **After every plan wave:** `pnpm test:unit`, `pnpm check`, `pnpm lint`, `pnpm banned`, `pnpm ui:guard`
- **Phase gate:** `pnpm build:root`, `build:sub`, `build:configured`, `pnpm csp:assert`, `pnpm seo:assert`, `pnpm budget:assert`, then e2e per project one at a time with `--workers=2`; `pnpm audit:deps` before any push
- **Before `/gsd:verify-work`:** full suite must be green
- **Max feedback latency:** 120 seconds for unit sampling

---

## Per-Task Verification Map

Task IDs are filled in by the planner; rows are keyed by requirement until then.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| TBD | TBD | 0/1 | INV-15 | — | N/A | core unit + property test | `pnpm exec vitest run --project core packages/core/src/finance/sensitivity-grid.test.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | INV-15 | — | grid writes nothing to IndexedDB; saved deal unchanged | e2e | `pnpm --filter web exec playwright test --project=root --workers=2 tests/e2e/investor/sensitivity-grid.spec.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | INV-15 / INV-16 | — | N/A | browser component | `pnpm exec vitest run --project web-browser apps/web/src/lib/features/investor/analyzer/SensitivityGrid.browser.test.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | INV-16 | — | no advice or ranking wording | unit | `pnpm exec vitest run --project web apps/web/src/lib/features/investor/analyzer/grid-copy.test.ts` and `pnpm banned` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | INV-16 | — | N/A | e2e (375 px, axe at 1280 and 375) | sensitivity-grid.spec.ts command above | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | INV-17 | address leak when hidden | hide-addresses removes name and address everywhere | web unit | `pnpm exec vitest run --project web apps/web/src/lib/features/investor/portfolio/summary-model.test.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | INV-17 / INV-18 | address or data in URL; address leak | no address in body text, title or URL when hidden; zero network calls | e2e (print media) | `pnpm --filter web exec playwright test --project=root --workers=2 tests/e2e/investor/portfolio-print.spec.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | INV-17 / INV-18 | CSP inline style | Tailwind classes only | unit + scripts | `pnpm exec vitest run --project web apps/web/src/lib/seo/paths.test.ts`; `pnpm exec vitest run --project scripts scripts/assert-csp.test.ts scripts/banned-terms.test.ts`; `pnpm csp:assert && pnpm seo:assert` | ✅ edit | ⬜ pending |
| TBD | TBD | TBD | a11y | — | N/A | e2e route walk | `pnpm --filter web exec playwright test --project=root --workers=2 tests/e2e/a11y.spec.ts tests/e2e/routing.spec.ts tests/e2e/layout.spec.ts` | ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `packages/core/src/finance/sensitivity-grid.test.ts`
- [ ] `SensitivityGrid.browser.test.ts`, `grid-copy.test.ts`, `summary-model.test.ts`, `PortfolioSummary.ssr.test.ts`
- [ ] `tests/e2e/investor/sensitivity-grid.spec.ts`, `tests/e2e/investor/portfolio-print.spec.ts`
- [ ] 25-property synthetic fixture under `portfolio/fixtures/`, built by a function, fictional addresses
- [ ] Mutation proof for the page-break and baseline guards (plant a failure, see red, revert)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Grid reads correctly with a real screen reader | INV-16 | automated checks cover markup, not speech output | Open a saved deal, open the grid, read the table with NVDA or VoiceOver: caption, column and row headers, and the saved-cell text are announced |
| Paper printout: no property row splits across pages | INV-17 | print engines differ from Chromium `page.pdf()` | Print the 25-property sample from Chrome and Safari to PDF and check page breaks, repeated header, totals and disclaimer |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 120s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
