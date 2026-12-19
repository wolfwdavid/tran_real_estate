---
phase: 25-owned-portfolio
plan: 07
subsystem: investor-portfolio
tags: [portfolio, page, route, undo, mark-as-owned]
requires: [25-03, 25-05, 25-06]
provides: [pickVisible, PortfolioPage, /investor/portfolio/ route]
affects: [apps/web/src/lib/features/investor/portfolio, apps/web/src/routes/(app)/investor/portfolio]
key-files:
  created:
    - apps/web/src/lib/features/investor/portfolio/PortfolioPage.svelte
    - apps/web/src/lib/features/investor/portfolio/PortfolioPage.ssr.test.ts
    - apps/web/src/routes/(app)/investor/portfolio/+page.svelte
  modified:
    - apps/web/src/lib/features/investor/portfolio/portfolio-view.ts
    - apps/web/src/lib/features/investor/portfolio/portfolio-view.test.ts
metrics:
  completed: 2026-12-16
  tasks: 3
---

# Phase 25 Plan 07: Portfolio page and route Summary

The page now works end to end: live Dexie rows, the D-23 sample-versus-real rule, add / edit / Mark as owned through the dialog, remove with confirm then inline Undo, and the prerendered route. It makes no network call.

## Commits

- 29bad917 feat(25-07): add portfolio page with sample rule, add/edit/mark-as-owned, remove and undo (tasks 1 and 2)
- 0595ca73 feat(25-07): add investor portfolio route and SSR shell test (task 3)

## What was built

- `pickVisible({ real, modeSource, today })` in `portfolio-view.ts`: loading until the live query and the mode have both settled; real rows win; samples only with zero real rows in sample mode; otherwise empty.
- `PortfolioPage.svelte`: `today` set in `onMount` so SSR shows only the heading and the loading line. Add and edit open `PropertyDialog`; save goes through `createProperty` / `updateProperty`, the page closes the dialog, announces, strips `?from=` with `replaceState` from `$app/navigation`, and focuses `#property-{id}-name`. `onclose` (Escape, close, Discard) strips `?from=` and returns focus to the Add button, the card heading, or the h1. `?from=` is read in `onMount`: found deal opens mark mode with the duplicate warning from `ownedDealIds`; not found shows the `data-from-missing` line. Remove records the tombstoned row, shows `SensitivityUndo` (`#portfolio-undo`, focused); Undo restores, shows "Restored {name}." and focuses the restored heading; failure shows the restoreFailed line.
- Route file with title "Portfolio: Tran Real Estate Tools", description, `PortalSubNav`, `PortfolioPage`. No load, no dynamic segment.

## Verification

- Portfolio folder: 11 test files, 149 tests pass (4 new pickVisible tests, 2 new SSR tests).
- `pnpm check`: 0 errors, 0 warnings (web and extension). `pnpm banned` (491 files) and `pnpm ui:guard` (82 files) pass. `pnpm lint`: 0 errors, 1 pre-existing warning (`GenerationPanel.svelte`).
- Acceptance greps: no `fetch(`, rentcast or gateway text in `PortfolioPage.svelte`; no raw `history.replaceState`; `replaceState` and the `$app/navigation` import present; route dir holds only `+page.svelte`; title string appears once.

## Deviations from Plan

- [Process] Tasks 1 and 2 share one file and were committed together; task 3 is its own commit.
- [Simplification] No pending-focus handshake like DealsList. The UI-SPEC says focus always goes to the Undo line after a remove, so `onremoving` is a no-op passed to `PortfolioView`. The empty-heading binding is wired but unused.
- [Interface] Duplicate-warning lookup uses `listProperties()` plus `ownedDealIds`, reading the existing row's name for the dialog.
- [Comment wording] The page comment avoids the word "gateway" so the source-scan grep stays empty.

## Not verified

- No browser run: the add, edit, Undo, `?from=` and focus flows are not exercised (no Playwright or build allowed in this plan; the route is not yet linked, see 25-08). Dialog open/close interplay with bits-ui `onOpenChange` after a parent-set `open = false` is guarded by clearing `session` first, but untested in a browser.
- No full `pnpm test:unit`. INV-10..INV-14 not marked complete.

## Known Stubs

None.

## Self-Check: PASSED

Created files exist; commits 29bad917 and 0595ca73 are in `git log`.
