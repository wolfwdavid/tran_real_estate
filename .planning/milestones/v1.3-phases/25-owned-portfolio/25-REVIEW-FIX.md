---
phase: 25-owned-portfolio
fixed_at: 2026-12-16T00:00:00Z
review_path: .planning/phases/25-owned-portfolio/25-REVIEW.md
iteration: 1
findings_in_scope: 8
fixed: 5
skipped: 3
status: partial
---

# Phase 25: Code Review Fix Report

**Source review:** `.planning/phases/25-owned-portfolio/25-REVIEW.md`

**Summary:**
- In scope by request: WR-01, WR-02, WR-03, IN-03, IN-04, plus the IN-05 test. IN-01, IN-02 and IN-05 (code) were deliberately left unfixed.
- Fixed: 5 (WR-01, WR-02, WR-03, IN-03, IN-04). IN-05 got a test only; it passed, so no code change was needed.
- Left unfixed by instruction: IN-01, IN-02.

## Fixed Issues

### WR-01: Page `today` frozen at mount

**Files modified:** `PortfolioPage.svelte`, `tests/e2e/investor/portfolio.spec.ts`
**Commit:** 074ff016
**Applied fix:** `refreshToday()` runs on `visibilitychange` (via `<svelte:document>`, only when visible) and when the add, edit or mark dialog opens. No timers. New e2e test: freeze clock at the 15th, add a unit with a lease ending 14 Jan (30 days), move the clock to the 20th, fire `visibilitychange`, expect "ends in 25 days". Mutation check: with the page reverted and rebuilt, the test fails ("ends in 30 days" stays); with the fix it passes.
**Status:** fixed (logic change, e2e-verified; owner may want to eyeball).

### WR-02: Duplicate default unit label

**Files modified:** `portfolio-form.ts`, `portfolio-form.test.ts`, `UnitRows.svelte`
**Commit:** 6a35d40c
**Applied fix:** `nextUnitLabel(units)` in the form model returns the lowest `Unit N` not used by a trimmed label; `UnitRows.add()` uses it. Unit tests cover continuing the sequence, the remove-Unit-1-then-add case (gives `Unit 1`), and trimmed or custom labels. The blank-label fallback in `validatePropertyForm` was not changed (the review offered it as optional).

### WR-03: Local-date tests vacuous in UTC

**Files modified:** `dates.test.ts`
**Commit:** 2550f5ba
**Applied fix:** The repo already pins `process.env.TZ = 'America/Los_Angeles'` in `agent/dates.test.ts`; the same pin is set at the top of `dates.test.ts` only. The vitest lane pins no TZ. New test: `new Date(2026, 11, 12, 23, 59)` has UTC day 2026-12-13 (asserted, proving the zone differs) and `localToday` must return 2026-12-12.
**Mutation:** `localToday` body swapped to `now.toISOString().slice(0, 10)`: 2 tests failed (`expected '2026-12-13' to be '2026-12-12'`, in the new test and the existing end-of-day test). Reverted: 6/6 pass. Not done: the review's suggested e2e case with a non-UTC `timezoneId`.

### IN-03: Dead and misdocumented surface

**Files modified:** `packages/core/src/finance/portfolio.ts`, `portfolio.test.ts`, `investor-port.ts`, `PortfolioPage.svelte`, `PortfolioView.svelte`, `PropertyCard.svelte`, `cards.ssr.test.ts`
**Commit:** 7b5d1c03
**Applied fix:** Removed `debtCount` (only its own test read it). `useModeSource` JSDoc now says `'rentcast'`. Removed `onremoving` end to end: grep showed the page passed a no-op, `PortfolioView` forwarded it, `PropertyCard` called it optionally, and no other caller or test supplied a real handler. Prettier collapsed the `PropertyCard` props destructuring onto fewer lines.

### IN-04: No-network scan covered one file

**Files modified:** `PortfolioPage.ssr.test.ts`
**Commit:** 9337fcb4
**Applied fix:** The regex now runs over every non-test `.ts` and `.svelte` file under `features/investor/portfolio/` (recursive, includes `fixtures/`), with a guard that the file list contains `PortfolioPage.svelte` and `portfolioRepo.ts`.

## IN-05 (test only)

Added e2e "editing the older of two properties keeps focus on its card after it re-sorts" (two properties, edit the older, assert it is first and its heading is focused). It passed on the first run, so there is no focus bug to fix and `pending.ready` was left alone. The test shipped in commit 074ff016 together with the WR-01 test.

## Left unfixed (by instruction)

- IN-01: dialog mode flicker during close after save.
- IN-02: `fromMissing` never cleared.

## Verification

- `pnpm check`: 0 errors, 0 warnings (web and extension).
- `pnpm lint`: 0 errors, 1 pre-existing warning in `apps/web/src/lib/ai/ui/GenerationPanel.svelte` (untouched).
- `pnpm test:unit` (plain, once, at the end): 418 files, 8257 tests, all passed.
- Playwright, root project, `--workers=2`, the two new tests only: 2 passed. The full `portfolio.spec.ts` was not re-run.

---

_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
