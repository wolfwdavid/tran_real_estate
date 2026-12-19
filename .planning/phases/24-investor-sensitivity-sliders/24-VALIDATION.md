---
phase: 24
slug: investor-sensitivity-sliders
status: complete
nyquist_compliant: true
wave_0_complete: true
created: 2026-12-11
---

# Phase 24 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Source: `24-RESEARCH.md` § Validation Architecture.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 5.1.2 (core node, web node, web browser via vitest-browser-svelte 3.1.0), Playwright 1.65.1 + @axe-core/playwright, fast-check |
| **Config file** | `vitest.config.ts` (projects), `apps/web/vitest.browser.config.ts`, `apps/web/playwright.config.*` |
| **Quick run command** | `pnpm vitest run packages/core/src/finance/sensitivity.test.ts apps/web/src/lib/features/investor/analyzer/sensitivity-state.svelte.test.ts` |
| **Full suite command** | `pnpm test:unit` then `pnpm test:e2e` (one Playwright project at a time, `--workers=2`); gates `pnpm check && pnpm lint && pnpm banned && pnpm ui:guard` |
| **Estimated runtime** | quick ~20 seconds; full unit ~3 minutes |

---

## Sampling Rate

- **After every task commit:** quick run command for the files touched, plus `pnpm check`
- **After every plan wave:** `pnpm test:unit`, `pnpm lint`, `pnpm banned`, `pnpm ui:guard`
- **Before `/gsd:verify-work`:** full unit suite, `pnpm build:root`, the new E2E spec on root and sub projects with axe, `pnpm budget:assert` green, before/after JS figure recorded
- **Max feedback latency:** 60 seconds

---

## Per-Task Verification Map

Task IDs are filled in by the planner. Requirement-level map:

| Requirement | Behavior | Test Type | Automated Command | File Exists | Status |
|-------------|----------|-----------|-------------------|-------------|--------|
| INV-07 / SC1 | Three levers, each slider plus number box; saved and what-if metrics with signed differences | browser + E2E | `SensitivityPanel.browser.test.ts`; `sensitivity.spec.ts -g "side by side"` | ✅ | ✅ green |
| INV-07 | `applySensitivity` + `analyze()` give hand-checked what-if numbers on a reference case | unit | `vitest run sensitivity.test.ts` | ✅ | ✅ green |
| INV-07 / D-05 | Typed in-range value used exactly; out-of-range capped with a note; thumb at nearest position | unit + browser | `sensitivity-state.svelte.test.ts`; browser test | ✅ | ✅ green |
| INV-08 / SC2, D-17 | Moving levers leaves snapshot, draft, unsaved flag and baseline analysis identical; draft row `updatedAt` unchanged after dragging | unit + E2E | `sensitivity-state.svelte.test.ts`; `sensitivity.spec.ts -g "no writes"` | ✅ | ✅ green |
| INV-08 / D-10, D-11 | Apply writes all moved levers; form parses to exactly the adjusted inputs; Undo restores; autosave then runs | unit round-trip + E2E | same; `sensitivity.spec.ts -g "apply"` | ✅ | ✅ green |
| INV-08 / SC3, D-18 | Reset returns to centre; results equal the saved result exactly on the nine reference deals and on generated deals | unit + property + E2E | `sensitivity.test.ts`; `sensitivity.spec.ts -g "reset"` | ✅ | ✅ green |
| INV-08 / D-12 | Editing rent, rate or vacancy resets only that lever; other edits keep the what-if | unit | `sensitivity-state.svelte.test.ts` | ✅ | ✅ green |
| INV-09 / SC4, D-13..D-15 | Four break-evens with crossing properties, every no-solution reason, readouts follow the other levers | unit + property + browser | `sensitivity.test.ts`; browser test | ✅ | ✅ green |
| D-19 | Disabled levers show a reason | browser | `SensitivityPanel.browser.test.ts` | ✅ | ✅ green |
| D-16 | Before/after initial JS recorded; slider chunk outside the initial closure; failed lazy import leaves number boxes working | script + browser | task-1 measurement; browser test | ✅ | ✅ green |
| Accessibility | `aria-valuetext` with units, labels, announce on commit only, no horizontal scroll at 375, axe clean | E2E + axe | `sensitivity.spec.ts -g "a11y"` | ✅ | ✅ green |
| D-20 | Banned terms, token-only classes | gates | `pnpm banned && pnpm ui:guard` | ✅ | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

### Mutation tests to run and record

1. D-12: swap the per-lever baseline for the whole inputs object; remove the baseline-tag compare. Each must fail a test.
2. D-17: leak the overrides into `draft()` or `dealSnapshot`. Snapshot equality and the E2E must fail.
3. D-18: compute the rate with a differing float path (for example `rateMilli * 0.001`, which differs from `rateMilli / 1000` for about 3,300 of the 25,001 thousandths, so the rate-unit test must loop over every thousandth 0..25000), or return a fresh copy at centre. The rate-unit loop and the centre-identity test must fail.
4. Once-only slider import: remove the guard. The import-count test must fail.

---

## Wave 0 Requirements

- [x] `packages/core/src/finance/sensitivity.ts` and `sensitivity.test.ts` (plus `index.ts` export)
- [x] `apps/web/src/lib/features/investor/analyzer/sensitivity-state.svelte.ts` and its node test
- [x] `SensitivityPanel.svelte`, `SensitivityLever.svelte`, `SensitivityPanel.browser.test.ts`
- [x] `apps/web/tests/e2e/investor/sensitivity.spec.ts`
- [x] Baseline measurement snippet for task 1 (calls `initialJs` from `scripts/assert-budget.mjs`)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Dragging feels right on a real phone | INV-07 | Touch feel cannot be asserted | Open `/investor/analyze/` on a phone, load the sample deal, drag each slider and type in each box |
| Wording reads as numbers, not advice | INV-09, D-20 | Tone judgement | Read the panel note, the break-even lines and each disabled reason |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 60s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** automated gates green 2026-12-13; owner UAT delegated 2026-12-18 (8 of 9 rows passed or accepted, row 9 screen reader deferred, optional, open debt)

## Task ID map (filled by the planner)

| Requirement row | Implemented in | Proven in |
|-----------------|----------------|-----------|
| INV-07 core numbers, D-02..D-05, D-19 | 24-01-T2 | 24-01-T3 |
| INV-07 / SC1 side by side, D-01, D-06, D-09 | 24-04-T1, 24-04-T2, 24-05-T1 | 24-04-T3, 24-05-T2, 24-06-T2 |
| INV-08 / D-17 isolation, zero writes | 24-03-T1 | 24-03-T3, 24-06-T2 |
| INV-08 / D-10, D-11, D-21 Apply and Undo | 24-03-T2, 24-05-T1 | 24-03-T2, 24-05-T2, 24-06-T2 |
| INV-08 / SC3, D-18 reset and centre equality | 24-01-T2 | 24-01-T3, 24-05-T2, 24-06-T2 |
| INV-08 / D-12 baseline edit rule | 24-03-T1, 24-06-T1 | 24-03-T3, 24-06-T2 |
| INV-09 / SC4, D-13..D-15, D-22 | 24-02-T1, 24-05-T1 | 24-02-T1, 24-05-T2 |
| D-16 before and after JS, lazy slider | 24-01-T1, 24-05-T1, 24-06-T3 | 24-05-T2 (mutation 4), 24-06-T3 |
| Accessibility | 24-04-T2, 24-05-T1 | 24-04-T3, 24-05-T2, 24-06-T2 |
| D-20 banned terms, token classes | 24-04-T1 | 24-07-T1 (gates) |
| Owner-only judgments | - | 24-07-T2 |
