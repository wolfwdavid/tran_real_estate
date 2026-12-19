---
phase: 25
slug: owned-portfolio
status: complete
nyquist_compliant: true
wave_0_complete: true
created: 2026-12-16
---

# Phase 25 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Source: `25-RESEARCH.md` § Validation Architecture. Where this file and the research differ from `25-CONTEXT.md` D-23 to D-28, the context wins.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 5.1.2 (core node, web node with fake-indexeddb 6.2.8, web browser via vitest-browser-svelte 3.1.0), Playwright 1.65.1 + @axe-core/playwright, fast-check |
| **Config file** | root `vitest.config.ts`, `packages/core/vitest.config.ts`, `apps/web/vite.config.ts`, `apps/web/playwright.config.ts`, lane manifest `tooling/vitest/lanes.ts` |
| **Quick run command** | `pnpm exec vitest run <touched test file> --maxWorkers=2` |
| **Full suite command** | `pnpm test:unit`, then Playwright one project at a time with `--workers=2`; gates `pnpm check && pnpm lint && pnpm banned && pnpm ui:guard && pnpm guard` |
| **Estimated runtime** | quick ~20 seconds; full unit ~3 minutes |

---

## Sampling Rate

- **After every task commit:** the touched file's test, plus `pnpm banned` after any copy edit
- **After every plan wave:** `pnpm test:unit`, `pnpm check`, `pnpm lint`, `pnpm ui:guard`, `pnpm guard`
- **Before `/gsd:verify-work`:** `pnpm build:root`, `csp:assert`, `seo:assert`, `budget:assert`, then the investor and backup Playwright specs on each project in turn; full unit suite green
- **Max feedback latency:** 60 seconds

---

## Per-Task Verification Map

Requirement-level map (task ids are in the Task ID map below):

| Requirement | Behavior | Test Type | Automated Command | File Exists | Status |
|-------------|----------|-----------|-------------------|-------------|--------|
| INV-10 | Owned inputs build an all-cash shell with occupied rent and no vacancy line; figures equal a live `analyze()` call; a vacant unit never changes figures | core unit + property | `vitest run packages/core/src/finance/portfolio.test.ts` | ✅ | ✅ green |
| INV-10 | Schema accepts valid rows; rejects a vacancy-kind line, negative or over-limit cents, 0 or 51 units, bad dates | web unit | `vitest run .../portfolio/schema.test.ts` | ✅ | ✅ green |
| INV-10 | Repo create, update, remove, restore; tombstone; `atPurchase` and `sourceDealId` kept on edit; `firstRecordAt` set once | web unit (fake-indexeddb, injected clock) | `vitest run .../portfolioRepo.test.ts` | ✅ | ✅ green |
| INV-10 / D-13, D-25, D-26 | Prefill from a deal: rent, expenses without vacancy, payment only when above 0, price shown read-only and not copied into value, other-income notice | web unit | `vitest run .../portfolio-form.test.ts` | ✅ | ✅ green |
| INV-10 / D-07, D-28 | Add, edit, remove with confirm then Undo, Mark as owned flow; deal unchanged | E2E + browser test of the dialog at 375 and 1280 px | `playwright test tests/e2e/investor/portfolio.spec.ts` | ✅ | ✅ green |
| INV-10 / D-14, D-16 | Owned tag from live rows; removal clears it; Undo restores it; deleting the deal leaves the property | web unit + render test of `DealCard` | `vitest run .../owned.test.ts` | ✅ | ✅ green |
| INV-11 | Rollup of rent, expenses, cash flow; occupancy shape "7 of 8 units occupied (88%)"; own-entries label | core unit + copy test | `portfolio.test.ts`, `copy.test.ts` | ✅ | ✅ green |
| INV-12 / D-10, D-24 | Debt sum; equity coverage "3 of 4"; blank balance counts as $0 with a note when a payment exists; blank value left out; entered date changes only when the value changes; cap rate on the value estimate | core unit + web unit | `portfolio.test.ts` | ✅ | ✅ green |
| INV-13 / D-06 | Lease ends: 90 days inclusive, ended first, vacant excluded, sorted, `today` injected, month, year and leap-day boundaries | core unit (table) + property test of ordering | `portfolio.test.ts` | ✅ | ✅ green |
| INV-14 / D-19, D-27 | Version 8 block; a version 7 database upgrades keeping its rows; table registered; pre-phase backup imports (merge is a no-op, replace clears); a portfolio row round-trips; an invalid row is rejected | web unit + E2E round trip | `vitest run apps/web/src/lib/storage/db.test.ts backup-registry.test.ts backup.test.ts data/schema-registry.test.ts`; `playwright test tests/e2e/backup-roundtrip.spec.ts` | ✅ | ✅ green |
| D-08, D-22, D-23 | Sample fixture is synthetic; shown only with sample mode on and zero real rows; never written (repo count stays 0) | web unit + `pnpm guard` | `vitest run .../sample-portfolio.test.ts` | ✅ | ✅ green |
| D-18 | Opening the page spends 0 RentCast calls in sample and live mode | E2E request counter | `portfolio.spec.ts` | ✅ | ✅ green |
| D-21 | No banned or advice phrases, no "market value", no "appraisal" in portfolio copy | copy unit (`checkAdviceLanguage`) + `pnpm banned` | `copy.test.ts` | ✅ | ✅ green |
| Registries | Nav list, routes list and contract, CSP expected pages, overview counts, privacy sentence | existing specs edited | `routes.spec`, `assert-csp.test`, `overview-counts.test`, `privacy-shared-origin.spec` | ✅ | ✅ green |
| Accessibility | axe at 1280 and 375, dialog focus and Escape, no horizontal scroll, Owned and Ended conveyed in text | E2E sweep entry | `playwright test tests/e2e/investor/sweep.spec.ts` | ✅ | ✅ green |

### Task ID map (implementing task / proving task)

| Requirement | Implemented in | Proven by |
|-------------|----------------|-----------|
| INV-10 (owned inputs, no vacancy line, figures equal `analyze()`) | 25-01-T1, 25-06-T1, 25-07-T1 | 25-01-T2, 25-01-T3 (mutations 1, 2), 25-10-T1 |
| INV-10 (schema, repo, tombstone, `atPurchase`, `firstRecordAt`) | 25-02-T1, 25-03-T2 | 25-02-T1, 25-03-T2 (mutations 6, 7) |
| INV-10 (prefill, Mark as owned, price read-only) | 25-06-T1, 25-08-T1 | 25-06-T1, 25-08-T1, 25-10-T1 |
| INV-10 (add, edit, remove, Undo, dialog at 375 and 1280 px) | 25-06-T2, 25-07-T1, 25-07-T2 | 25-06-T3, 25-10-T1, 25-10-T3 |
| INV-10 (Owned tag from live rows) | 25-03-T1, 25-08-T1 | 25-03-T1 (mutation 10), 25-10-T1 |
| INV-11 (rollup, occupancy shape, own-entries label) | 25-01-T1, 25-04-T2, 25-04-T3 | 25-01-T2, 25-04-T2, 25-04-T3 |
| INV-12 (debt, equity coverage, D-24 blank balance, cap rate on value) | 25-01-T1, 25-05-T1 | 25-01-T2, 25-01-T3 (mutation 3), 25-05-T1 |
| INV-13 (lease ends, 90 days inclusive) | 25-01-T1, 25-04-T3 | 25-01-T2, 25-01-T3 (mutation 8), 25-04-T3 |
| INV-14 (version 8, backup registry, pre-phase import, replace) | 25-02-T2 | 25-02-T3 (mutations 4, 5), 25-10-T2 |
| D-08, D-22, D-23 (samples) | 25-03-T3, 25-05-T3, 25-07-T1 | 25-03-T3, 25-10-T1 |
| D-18 (zero calls) | 25-07-T3 | 25-10-T1, 25-10-T3 (mutation 9) |
| D-21 (copy rules) | 25-04-T2 | 25-04-T2, `pnpm banned` |
| Registries (nav, routes, CSP pages, overview counts, privacy) | 25-08-T2, 25-09-T1 | 25-08-T2, 25-09-T1, 25-11-T1 |
| Accessibility (axe, overflow, focus, text) | 25-05-T2, 25-06-T2, 25-07-T2 | 25-10-T1, 25-10-T2, 25-11-T1 |

Run evidence (25-11-T1, 2026-12-16): check, lint, banned, ui:guard, test:unit (418 files, 8253 tests), three builds, csp, seo, budget, Playwright root (whole suite), sub (whole suite) and configured (56), smoke:local, guard, fixtures, hygiene, secrets, workflows all green; `pnpm audit:deps` reports one moderate advisory (semver, dev toolchain, not from this phase); cleared afterwards by the semver override cb6b5cba (audit:deps clean at 90ec8a66).

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

### Mutation tests to run and record (apply, see a test fail, revert)

1. Vacancy: include vacant rent, or add a vacancy line, in the owned inputs.
2. Payment: drop the subtraction in cash flow; remove the payment-above-zero guard on DSCR.
3. Equity coverage: count unvalued properties as value 0.
4. Registry: remove the portfolio table from the built-in backup list.
5. Pre-phase import: make the portfolio table required on import.
6. `firstRecordAt`: delete the meta write in create.
7. Entered date: re-stamp on every save.
8. Lease window: `<= 90` to `< 90`; drop the ended branch; sort descending.
9. Zero calls: call the gateway once from the page.
10. Owned tag: include tombstoned rows.

---

## Wave 0 Requirements

- [x] `packages/core/src/finance/portfolio.test.ts` and the export in `finance/index.ts`
- [x] `features/investor/portfolio/{schema,portfolioRepo,portfolio-form,owned,copy,sample-portfolio}.test.ts`
- [x] Property dialog browser test at 375 and 1280 px
- [x] `tests/e2e/investor/portfolio.spec.ts`
- [x] Edits to the pinned tests listed in `25-RESEARCH.md` Q3 and Q6
- [x] Each new test file placed in the correct lane (`tooling/vitest/lanes.ts`)

No framework install.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Page reads clearly on a real phone; the form is usable with an on-screen keyboard | INV-10 | Real-device layout and keyboard | Owner UAT rows 1 (passed by script, emulation) and 15 (deferred: real phone, open debt) |
| Wording reads as own entries, not appraisal or advice | INV-11, INV-12 | Tone judgement | Owner UAT rows 3 and 16 (accepted on delegation, 2026-12-18) |

---

## Validation Sign-Off

- [x] All tasks have an automated verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all missing references
- [x] No watch-mode flags
- [x] Feedback latency under 60s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** automated gate green 2026-12-16; owner UAT delegated 2026-12-18 (15 of 16 rows passed or accepted, row 15 real phone deferred, open debt)
