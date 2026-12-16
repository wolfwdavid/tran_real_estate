---
phase: 25-owned-portfolio
plan: 09
subsystem: investor-portfolio
tags: [privacy, settings, readme, docs]
requires: [25-08]
provides: [privacy and settings copy naming owned properties, README schema 8 and portfolio route]
affects: [privacy page, settings storage lists, README.md, privacy-shared-origin.spec.ts]
key-files:
  modified:
    - apps/web/src/routes/(marketing)/legal/privacy/+page.svelte
    - apps/web/tests/e2e/privacy-shared-origin.spec.ts
    - apps/web/src/lib/features/shared/settings/BackupExport.svelte
    - apps/web/src/lib/features/shared/settings/StorageSection.svelte
    - apps/web/src/lib/features/shared/settings/ForgetAllDialog.svelte
    - apps/web/src/lib/features/shared/settings/ImportPreview.svelte
    - README.md
    - apps/web/src/lib/features/studio/boundaries.test.ts
metrics:
  completed: 2026-12-16
  tasks: 1
---

# Phase 25 Plan 09: Privacy, settings and README copy Summary

The privacy page, the four settings lists of stored data and the README now name owned properties, and the one pinned privacy sentence in the e2e spec moved with the page.

## Commits

- 62e44ad6 docs(25-09): name owned properties in privacy page, settings lists and README (task 1)
- ba267154 test(25-09): allow the portfolio store schemas in the studio import-graph boundary (deviation 1)

## What changed

- Privacy page: the storage sentence now reads "Your saved searches, deals, owned properties, contacts, and drafts are kept in your browser's storage on this device. Owned properties include the rents, loan balances, value estimates and lease dates you type in; they are not sent to Tran."; the analytics "never sends" list and the deletion sentence gain "owned properties"; `updated` is "16 December 2026".
- `privacy-shared-origin.spec.ts`: the pinned deletion sentence updated in the same commit. A repo grep (`apps`, `scripts`, `docs`, README) found no other pin of any edited sentence; the settings strings are not asserted anywhere (the "Nothing to back up yet." prefix tested by two e2e specs is unchanged).
- Settings copy (wording only): BackupExport (two sentences), StorageSection, ForgetAllDialog, ImportPreview.
- README: Dexie schema version 8 (the "version 5" text is gone), `portfolio` ('Owned properties', Phase 25) added to the backed-up tables, `/investor/portfolio/` row in the Routes table, and a Portfolio bullet in the Investor list.

## Verification

- `scripts/readme.test.ts` + `scripts/trust-claims.test.ts`: 26 tests pass. `apps/web/src/lib/features/shared/settings`: 9 tests pass. `pnpm banned` (491 files) passes. `pnpm check`: 0 errors, 0 warnings. `pnpm lint`: 0 errors, 1 pre-existing warning (`GenerationPanel.svelte`).
- Acceptance: "owned properties" appears on 3 lines of the privacy page (the line-wrapped first sentence adds a fourth occurrence); `grep "schema version 5" README.md` prints nothing; `grep "investor/portfolio" README.md` prints the route row and the bullet.
- Full `pnpm test:unit` run after the plan: 8251 of 8253 pass. The 2 failures were (a) the studio import-graph boundary test (fixed, deviation 1) and (b) `test-lanes.test.ts` "repo sweep", a 5 s timeout while another job ran alongside; it passes alone (with the boundary test, 25 tests). A second full run also hit a one-off browser-lane dynamic-import failure for `ShortlistCard.browser.test.ts`, unrelated to these files; not rerun in isolation.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Studio boundary test did not know the portfolio schemas**
- **Found during:** full `pnpm test:unit` after the copy edits
- **Issue:** `features/studio/boundaries.test.ts` pins the investor store schemas that the shared registries import. Phase 25 added `investor/portfolio/schema.ts` and `tables.ts` to those registries, so the test failed. Not caused by this plan's copy edits; introduced earlier in the phase.
- **Fix:** added the two portfolio files to `DB_SCHEMAS`.
- **Files modified:** apps/web/src/lib/features/studio/boundaries.test.ts
- **Commit:** ba267154

## Not verified

- No build, no Playwright (by plan): the privacy spec is typechecked, not executed until plan 25-10.
- The README Backups paragraph still lists only the Phase 7 investor tables plus `portfolio`; it does not mention the agent (v6) and studio (v7) tables. Left as is (out of scope).
- INV-10..INV-14 not marked complete.

## Known Stubs

None.

## Self-Check: PASSED

Commits 62e44ad6 and ba267154 are in `git log`.
