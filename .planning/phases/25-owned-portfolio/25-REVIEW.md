---
phase: 25-owned-portfolio
reviewed: 2026-12-16T00:00:00Z
depth: deep
files_reviewed: 38
files_reviewed_list:
  - packages/core/src/finance/portfolio.ts
  - packages/core/src/finance/portfolio.test.ts
  - packages/core/src/finance/index.ts
  - apps/web/src/lib/features/investor/portfolio/schema.ts
  - apps/web/src/lib/features/investor/portfolio/tables.ts
  - apps/web/src/lib/features/investor/portfolio/dates.ts
  - apps/web/src/lib/features/investor/portfolio/dates.test.ts
  - apps/web/src/lib/features/investor/portfolio/owned.ts
  - apps/web/src/lib/features/investor/portfolio/portfolioRepo.ts
  - apps/web/src/lib/features/investor/portfolio/portfolioRepo.test.ts
  - apps/web/src/lib/features/investor/portfolio/portfolio-form.ts
  - apps/web/src/lib/features/investor/portfolio/portfolio-view.ts
  - apps/web/src/lib/features/investor/portfolio/copy.ts
  - apps/web/src/lib/features/investor/portfolio/copy.test.ts
  - apps/web/src/lib/features/investor/portfolio/fixtures/sample-portfolio.ts
  - apps/web/src/lib/features/investor/portfolio/TotalsStrip.svelte
  - apps/web/src/lib/features/investor/portfolio/LeaseEnds.svelte
  - apps/web/src/lib/features/investor/portfolio/PropertyCard.svelte
  - apps/web/src/lib/features/investor/portfolio/PortfolioView.svelte
  - apps/web/src/lib/features/investor/portfolio/UnitRows.svelte
  - apps/web/src/lib/features/investor/portfolio/PropertyDialog.svelte
  - apps/web/src/lib/features/investor/portfolio/PortfolioPage.svelte
  - apps/web/src/lib/features/investor/portfolio/PortfolioPage.ssr.test.ts
  - apps/web/src/lib/features/investor/portfolio/owned.test.ts
  - apps/web/src/lib/storage/db.ts
  - apps/web/src/lib/storage/db.test.ts
  - apps/web/src/lib/storage/backup-registry.ts
  - apps/web/src/lib/features/investor/deals/DealCard.svelte
  - apps/web/src/lib/features/investor/deals/DealCard.ssr.test.ts
  - apps/web/src/lib/features/investor/deals/DealsList.svelte
  - apps/web/src/lib/features/investor/nav.ts
  - apps/web/src/lib/features/investor/overview/InvestorOverview.svelte
  - apps/web/src/lib/features/investor/overview/overview-counts.ts
  - apps/web/src/lib/features/investor/data/investor-port.ts
  - apps/web/src/lib/features/agent/tasks/CalendarExport.svelte
  - apps/web/src/routes/(app)/investor/portfolio/+page.svelte
  - apps/web/src/routes/(marketing)/legal/privacy/+page.svelte
  - apps/web/tests/e2e/investor/portfolio.spec.ts
findings:
  critical: 0
  warning: 3
  info: 5
  total: 8
status: issues_found
---

# Phase 25: Code Review Report

**Reviewed:** 2026-12-16
**Depth:** deep
**Files Reviewed:** 38
**Status:** issues_found

## Summary

Reviewed the owned-portfolio math, schema, repo, form model, view model and every component, plus the Dexie v8 block, backup registry, deals tag, overview, privacy copy, the Phase 23 CalendarExport wrap fix and the e2e spec. No structural (fallow) findings were supplied.

The areas you asked me to attack held up:

- **Money.** Integer cents throughout. Blank value estimate gives null equity and is excluded from coverage. Blank balance counts as $0 in equity (D-24). Payment of null or 0 gives DSCR null. Vacant units contribute $0 rent. The 50-unit by $1M cap keeps sums under MAX_CENTS. No float enters the sums.
- **Lease window.** Day 90 is included, day 91 is not. Ended leases sort first. The math is UTC-only on Y/M/D parts, so there is no DST or timezone drift.
- **Storage.**
  - Dexie v8 is additive only.
  - `firstRecordAt` is written once, inside the create transaction.
  - `atPurchase` and `sourceDealId` are carried from the stored row on update, so edits cannot change them.
  - Every write goes through `portfolioRecordSchema.parse`.
  - Every write path I traced hands the repo plain data: `$state.snapshot` in submit, validate and undo, and fresh objects from `validatePropertyForm`.
  - A pre-phase backup imports, because the import loop treats a missing table as an empty list.
- **`?from=`.** The URL value is only used as a Dexie key. The stored `sourceDealId` comes from the loaded deal record and is also zod-uuid checked, so an untrusted id cannot be written.
- **Network.** No `{@html`, `fetch`, or RentCast access in the portfolio feature.
- **Tenant data.** No tenant or contact field exists in the schema or the form.

I found no blockers. The findings below are three warnings and five minor items.

## Warnings

### WR-01: Page `today` is frozen at mount, so the lease view, the dialog date chips and the stored date can disagree after midnight

**File:** `apps/web/src/lib/features/investor/portfolio/PortfolioPage.svelte:41,190`
**Issue:** `today` is set once in `onMount` and never refreshed. It feeds `buildPortfolioView` (the ended/ending classification and the 90-day window), `PropertyDialog` (`enteredChip`, lines 367-368) and the sample fixture dates.

The repo stamps `enteredOn` with a fresh `localToday()` at save time (`portfolioRepo.ts:71`). Failing scenario: the tab stays open past local midnight. The dialog chip still reads "entered 15 Dec 2026" while the saved row is stamped 16 Dec. A lease ending on the 16th still shows "ends today" or "ends in 1 day", and the ended list is a day behind until reload.

**Fix:** Refresh `today` on `visibilitychange` and `focus`, and on a timer aimed at the next local midnight. For example, inside `onMount`:
```ts
const refresh = () => { const t = localToday(); if (t !== today) today = t; };
document.addEventListener('visibilitychange', refresh);
window.addEventListener('focus', refresh);
return () => { document.removeEventListener('visibilitychange', refresh); window.removeEventListener('focus', refresh); };
```
`onMount` currently returns nothing on the happy path, so also keep the `?from=` early return working.

### WR-02: "Add unit" can create a duplicate default label, which makes lease-end rows indistinguishable

**File:** `apps/web/src/lib/features/investor/portfolio/UnitRows.svelte:48-50` (also `portfolio-form.ts:218`)
**Issue:** The new label is `defaultUnitLabel(units.length + 1)`. Failing scenario: units are [Unit 1, Unit 2, Unit 3]. Remove Unit 1, then press Add unit. The new unit is labelled "Unit 3", the same as an existing unit.

Nothing flags duplicates. Both rows then render as "Property, Unit 3" in the Upcoming lease ends list (`leaseRowName`) and in the unit lists. That defeats the purpose of the list when both leases are near their end. The same collision happens when a blank label falls back to `Unit ${i+1}` at validation time.

**Fix:** In `add()`, choose the smallest `Unit N` not already used, comparing trimmed labels:
```ts
const used = new Set(units.map((u) => u.label.trim()));
let n = units.length + 1;
while (used.has(c.defaultUnitLabel(n))) n += 1;
```
Apply the same rule to the blank-label fallback in `validatePropertyForm`, or reject duplicate labels with an error.

### WR-03: The "local date" tests cannot fail in a UTC test run, so the local-versus-UTC date guard is vacuous

**File:** `apps/web/src/lib/features/investor/portfolio/dates.test.ts:4-10`, `apps/web/tests/e2e/investor/portfolio.spec.ts:39-41`
**Issue:** `localToday` is tested with `new Date(2026, 11, 12, 23, 59)` and `new Date(2026, 0, 5, 0, 1)`. When the process timezone is UTC, which is the default on CI runners and in this repo (no `TZ`, `timezoneId` or `process.env.TZ` set in the vitest config, Playwright config or workflows), local and UTC fields are identical. A regression to `toISOString().slice(0, 10)` therefore passes both tests.

The e2e `freezeClock` pins `T12:00:00`, which is far from midnight, so it cannot detect the regression either. The risk the plan called out (a local-date parser or formatter that silently uses UTC) is untested.

**Fix:** Pin the timezone for this test. Either set `TZ=America/Los_Angeles` for the unit project, or assert against an explicit offset date. For example, with the process timezone forced west of UTC, `localToday(new Date(2026, 11, 12, 23, 59))` must be `2026-12-12`, whereas a UTC implementation returns `2026-12-13`. Add an e2e case with `page.clock.setFixedTime` at 23:30 local in a non-UTC `timezoneId`.

## Info

### IN-01: Mode flips to "add" while the dialog is still animating closed after a save

**File:** `apps/web/src/lib/features/investor/portfolio/PortfolioPage.svelte:145-148,259`
**Issue:** `onsave` sets `session = null` before `open = false`, and the dialog gets `mode={session?.mode ?? 'add'}`. During the close transition, an edit or mark dialog re-renders with the "Add property" title, the add description and the "Save property" label, and the mark notice disappears. This is a visible flicker, not a data bug.
**Fix:** Keep the last mode in a separate variable (for example `lastMode`) for the dialog prop, or set `open = false` first and clear `session` in the close callback.

### IN-02: `fromMissing` is never cleared

**File:** `apps/web/src/lib/features/investor/portfolio/PortfolioPage.svelte:71,196`
**Issue:** After a stale `?from=` shows "That saved deal could not be found", the message stays on screen for the whole visit, including after the user adds a property by hand.
**Fix:** Set `fromMissing = false` in `openAdd`, `openEdit` and `onsave`.

### IN-03: Dead and misdocumented surface

**File:** `packages/core/src/finance/portfolio.ts:68,135,151`; `apps/web/src/lib/features/investor/data/investor-port.ts` (`useModeSource` JSDoc); `PortfolioPage.svelte:252`, `PortfolioView.svelte:21`
**Issue:**
- `PortfolioTotals.debtCount` is computed but nothing outside tests reads it.
- The `useModeSource` doc says the value is `'sample'`, `'live'` or null. `resolveMode` actually returns `'sample'` or `'rentcast'` (`data/mode.ts:23-26`). `pickVisible` handles it correctly because it only tests for `'sample'`.
- `onremoving` is a required `PortfolioView` prop that the page satisfies with `() => undefined`.

**Fix:** Drop `debtCount`, or show it. Correct the JSDoc to `'sample' | 'rentcast' | null`. Make `onremoving` optional or remove it from `PortfolioView`.

### IN-04: The `PortfolioPage` no-network guard inspects only one source file

**File:** `apps/web/src/lib/features/investor/portfolio/PortfolioPage.ssr.test.ts:23-26`
**Issue:** The "no gateway, rentcast or fetch" test greps only `PortfolioPage.svelte`. A network call added in `portfolioRepo.ts`, `portfolio-view.ts` or a child component would pass this test. The real zero-call guarantee comes from the two e2e counting-mock tests, which are sound.
**Fix:** Run the same regex over every non-test `.ts` and `.svelte` file in the `portfolio/` folder, as `copy.test.ts` already does for `{@html`.

### IN-05: Edit-save focus is tested only with a single card

**File:** `apps/web/tests/e2e/investor/portfolio.spec.ts:457-506` and the add-by-hand edit at lines 244-268
**Issue:** On edit, the page's `pending.ready` is true immediately because the row id already exists in the stale list. Focus therefore moves to the heading before the live query re-emits. Edited rows sort to the top (`updatedAt` descending), so in a multi-card portfolio the card can move after focus is set. Both e2e edit paths use a one-card portfolio, so a focus drop from the keyed move would go unnoticed.

I did not run a browser to confirm the drop, so I am reporting only the verified test gap.
**Fix:** Add an e2e case with two or more properties: edit and save the lower card, then assert its heading is focused. If it fails, make `ready` wait for the row's `updatedAt` to change, instead of only checking that the id exists.

---

_Reviewed: 2026-12-16_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: deep_
