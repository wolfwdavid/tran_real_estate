---
phase: 25-owned-portfolio
verified: 2026-12-16T16:30:00Z
status: human_needed
score: 5/5 roadmap success criteria verified in code (owner UAT pending)
overrides_applied: 0
gaps: []
human_verification:
  - test: "25-HUMAN-UAT.md rows 1-16 (phone layout and on-screen keyboard, keyboard-only dialog, wording tone, replace-mode import warning, Mark as owned, own-numbers check, sample properties, design-pass question, nine accept/ask-for-change defaults)"
    expected: "Owner answers pass / accept, or asks for changes"
    why_human: "Real-device layout, tone judgement and owner decisions cannot be checked from code"
---

# Phase 25: Owned Portfolio Verification Report

**Phase goal:** An investor can track the properties they own, see what the portfolio is worth and earning from their own entries, and keep it in their backup.
**Verified:** 2026-12-16 (phase base `1d8db441`, tip `a3159e45`)
**Status:** human_needed. All code-level truths verified; no gaps. Plan 11 is paused at owner UAT (16 rows pending), so `25-11-SUMMARY.md` is absent and INV-10..14 are deliberately still Pending in REQUIREMENTS.md. Both are expected.
**Re-verification:** No, initial verification.

## Observable truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Add/edit/remove by manual entry or Mark as owned; per-property figures from the unchanged `analyze()` (SC1) | VERIFIED | `packages/core/src/finance/portfolio.ts` `ownedFigures` calls `analyze(ownedInputs(p))` (l.99-100); `git diff 1d8db441..HEAD` touches no `analyze.ts` (only `finance/index.ts` export + new files). Repo create/update/remove/restore in `portfolioRepo.ts`; page wiring in `PortfolioPage.svelte` (add, edit, `?from=` mark, remove with Undo). Tests: `portfolio.test.ts` 43 passed (run); `portfolioRepo.test.ts`, `PropertyDialog.browser.test.ts`, `portfolio.spec.ts` (e2e, 712 lines). |
| 2 | Vacant units earn $0 and no vacancy line | VERIFIED | `ownedInputs` sums rent over `u.occupied` only (l.85-86) and filters `kind !== 'vacancy'` (l.95); schema excludes the vacancy kind (`schema.ts` l.75); form strips it (`portfolio-form.ts` `withoutVacancy`). |
| 3 | Totals strip: rent, expenses, cash flow, occupancy shape "7 of 8 units occupied (88%)", labelled as own entries (SC2) | VERIFIED | `portfolioTotals` (l.124-160); `copy.ts` l.48-55 `occupancyLine`; `TotalsStrip.svelte`; tests `copy.test.ts`, `totals-lease.ssr.test.ts`. |
| 4 | Loan balance and value estimate; total debt and equity with coverage line; D-24 (SC3) | VERIFIED | `ownedFigures` equity = value - (loan ?? 0), null without a value (l.116); totals track `debtCount`, `equityCovered`; `copy.ts` `coverageLine` ("Equity covers 3 of 4 ...; 1 has no value entered") and the "A blank loan balance counts as $0." note (l.42). |
| 5 | Lease ends within 90 days inclusive, ended first, vacant excluded (SC4) | VERIFIED | `leaseEnds` (l.174-206): skips vacant, `> windowDays` excluded (90 inclusive), sort by `Number(b.ended)-Number(a.ended)` then days; `LEASE_WINDOW_DAYS = 90`. Tests `portfolio.test.ts` l.240-255 (day 90 in, 91 out). |
| 6 | Dexie version 8 + table in built-in backup list; pre-phase backup imports (SC5) | VERIFIED | `db.ts` `this.version(8).stores(PORTFOLIO_STORES)` (additive only); `backup-registry.ts` DEFAULT_TABLES includes `...PORTFOLIO_BACKUP_TABLES`; tests `backup.test.ts` (33 passed, run) incl. l.447 replace of pre-portfolio backup (D-27), `db.test.ts`, `backup-registry.test.ts`; e2e `backup-roundtrip.spec.ts`. |
| 7 | Mark as owned prefill: D-25 price shown read-only, not copied to value; D-26 payment only when > 0, other income notice only | VERIFIED | `portfolio-form.ts` `formFromDeal` (l.~125-150): `value: ''`, `balance: ''`, payment only when `> 0`, `atPurchase` frozen copy, price/other income returned as `notices`. `portfolio-form.test.ts` (326 lines). |
| 8 | Owned tag from live rows only; deal unchanged | VERIFIED | `owned.ts` `ownedDealIds` keeps rows with `deletedAt === undefined`; `deals/+page.svelte` passes `ownedDealIds(portfolioLive())`; `DealCard.svelte` renders tag + "Marked as owned" link; `owned.test.ts`, `DealCard.ssr.test.ts`. |
| 9 | Samples only with sample mode on and zero real rows; never written | VERIFIED | `portfolio-view.ts` `pickVisible` (real rows win; `modeSource === 'sample'` only when none; else empty); `sample-portfolio.ts` has no repo/storage imports (asserted by `sample-portfolio.test.ts` l.71-74). |
| 10 | Zero RentCast calls from the page | VERIFIED | grep of portfolio feature for gateway/rentcast/fetch returns no non-test hits; route is a prerendered shell with no load function; e2e request counter in `portfolio.spec.ts`. |
| 11 | Nav, overview card, route registries, privacy sentence | VERIFIED | `nav.ts` Portfolio entry; `InvestorOverview.svelte` portfolio card + `overview-counts.ts` `owned`; `tests/e2e/routes.ts`, `investor/routes.spec.ts`, `scripts/assert-csp.mjs` page list; privacy page names owned properties (updated 16 December 2026). |
| 12 | No deferred idea built (then-vs-now, cash-on-cash on cards, refresh button, print view, tenant fields) | VERIFIED | Grep of the feature for cash-on-cash, print, refresh finds nothing; `atPurchase` is stored but not rendered as a comparison; no tenant/phone/email fields (form header and schema comment state the exclusion). |

**Score:** 12/12 code-level truths; 5/5 roadmap success criteria.

## Requirements coverage

INV-10, INV-11, INV-12, INV-13, INV-14: implementation evidence found for each (rows 1-6 above). Left Pending in REQUIREMENTS.md until owner UAT closes, as intended. No orphaned requirement IDs for Phase 25.

## Anti-patterns

None blocking. No TBD/FIXME/XXX debt markers found in the phase's feature files by the spot greps run.

## Spot-checks run

| Check | Result |
|-------|--------|
| `vitest run packages/core/src/finance/portfolio.test.ts` | 43 passed |
| `vitest run apps/web/src/lib/storage/backup.test.ts` | 33 passed |

Builds, Playwright and the full unit suite were not rerun by instruction; results are as recorded in commit `a3159e45` and `25-VALIDATION.md` (418 files / 8253 tests, three builds, csp, seo, budget, Playwright all green).

## Open items for the owner (not phase gaps)

- `pnpm audit:deps` fails on one moderate `semver` advisory in the dev toolchain (not introduced by this phase).
- Plan 11 task 3 (UAT) pending: after answers, write `25-11-SUMMARY.md`, mark INV-10..14 complete, run `phase.complete`.
- UAT row 13: the Phase 23 calendar-button wrap fix (`fdf12fa3`) needs owner acceptance.

## Human verification required

All 16 rows in `25-HUMAN-UAT.md`: real-phone layout with keyboard (rows 1, 15), keyboard-only dialog (2), wording tone (3, 16), replace-mode import warning (4, 14), Mark as owned flow (5), own-numbers check (6), samples (7), design-pass question (8), and the defaults to accept (9-13).

---
_Verified: 2026-12-16 by gsd-verifier_

## UAT outcome (2026-12-18)

The owner delegated the UAT on 2026-12-18. Of 16 rows in 25-HUMAN-UAT.md: 15 passed or accepted (rows 1, 2, 5, 6, 7, 13 checked on the owner's behalf by script or arithmetic; rows 3, 4, 8, 9, 10, 11, 12, 14, 16 accepted at the recommended default), 1 deferred (row 15, a real phone with the on-screen keyboard). Status stays `human_needed` for that one deferred row, carried as open debt, not as a pass.
