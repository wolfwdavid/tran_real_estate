---
phase: 26-hud-fair-market-rent
plan: 05
subsystem: data
tags: [hud, fmr, loader, eslint, trust-claim, zod]
requires:
  - phase: 26-hud-fair-market-rent
    provides: "26-04 committed fmr.json and core FmrData"
provides:
  - "apps/web/src/lib/data/hud/load.ts: loadHudFmr(fetchFn), parseHudFmr, resetHudFmrMemo, HudFmr"
  - "fetch allowed in a fifth adapter folder (lib/data/hud); trust claim, ESLint and both pinned tests say five"
  - "barrel export of loadHudFmr and the HudFmr type"
affects: [26-06, 26-07, 26-11]
tech-stack:
  added: []
  patterns: ["injected fetchFn, module-level memo cleared on failure", "zod/mini schema then an index bound check"]
key-files:
  created:
    - apps/web/src/lib/data/hud/load.ts
    - apps/web/src/lib/data/hud/load.test.ts
  modified:
    - eslint.config.js
    - apps/web/src/lib/content/trust/claims.ts
    - scripts/trust-claims.test.ts
    - scripts/eslint-rules.test.ts
    - apps/web/src/lib/data/index.ts
key-decisions:
  - "The core type is imported from @tran/core/markets (the package has no ./markets/fmr export)"
requirements-completed: []
duration: 50min
completed: 2026-12-17
---

# Phase 26 Plan 05: Fetch allowlist and the HUD loader Summary

**One new fetch site (`lib/data/hud/load.ts`) behind a five-folder allowlist whose public claim, ESLint config and both pinned tests changed in one commit; the loader validates the real file, makes one request per page load and retries after a failure.**

DATA-08 is intentionally NOT marked complete (owner UAT first).

## Task Commits

1. Task 1, allowlist trio: `18b30fb6`
2. Task 2, loader, test, barrel line: `75c690bd`
3. Task 3: no source change (evidence below)

## Tests

- `load.test.ts`: 22 passed (loader behaviour, 13 schema rejections, valid file read through `lookupFmr`, the real committed file parses with FY2027, more than 2000 areas and more than 20,000 ZIPs).
- `trust-claims.test.ts` 20 passed; `eslint-rules.test.ts` 140 passed (3 new: hud adapter-folder row, shared/fmr fetch control, hud/load.ts rejected versus barrel allowed); `test-lanes.test.ts` 19 passed (no new lane row needed, the loader test is in the default `web` lane).
- `pnpm check` 0 errors; `pnpm lint` 0 errors (the one pre-existing GenerationPanel warning); `package.json` and `pnpm-lock.yaml` untouched; `git grep "four adapter folders"` prints nothing.

## Mutation evidence

Each: edit, run the named test, `git checkout -- <file>`, rerun green.

| Id | Mutation | Red | Green |
|----|----------|-----|-------|
| M14 | remove `memo = null` in the catch | `a failed load does not stick ... (M14)`, `a non-OK status rejects and does not stick`, `a malformed file rejects and does not stick (M16)` | 22 passed |
| M15 | `memo ??=` becomes `memo =` | `two loads make one fetch call (M15)` | 22 passed |
| M16 | skip `schema.parse` | 12 failed: `a malformed file rejects ... (M16)` and 11 `rejects ...` rows (rent length 4 and 6, zero, negative, fractional, negative zips value, non 5-digit ZIP key, non 5-digit spanZips entry, missing fiscalYear, wrong schema, wrong version) | 22 passed |
| M19 | remove `${WEB}/lib/data/hud/**` from the exemption | `eslint-rules > adapter folder apps/web/src/lib/data/hud: fetch() is allowed`; `trust-claims > the fetch rule statement counts every place the rule is switched off` | 140 and 20 passed |
| M20 | first try: add `'!\#lib/data/hud/load.ts'` to `DATA_INTERNALS` | stayed GREEN (gitignore semantics: a file under an excluded parent cannot be re-included, and the `**/lib/data/**` pattern also holds), so not a real loosening; replaced by removing the two `\#lib/data/*` and `\#lib/data/**` patterns | with that mutation 11 failed, including the new `features/shared importing #lib/data/hud/load.ts is rejected; the barrel is allowed`, plus the existing gateway, rentcast, ledger and storage rows; 140 passed after revert |
| M21 | claim text back to "four adapter folders" | `trust-claims > the fetch rule statement counts every place the rule is switched off` | 20 passed |

After the last revert `git status` shows only the unrelated `.planning/config.json`.

## Deviations from Plan

**1. [Rule 3] Type import path.** `@tran/core/markets/fmr` is not an export of the package; used `@tran/core/markets`.

**2. Loader header comment reworded** so the plan's grep for gateway, ledger, Dexie and Provenance prints nothing.

**3. M20 first attempt was not a real mutation** (see table); the effective mutation is recorded.

## Auth gates

None.

## Known Stubs

None.

## Threat Flags

None.

## Not verified

- The loader is not exercised against a real browser fetch of the built site (plan 26-12 e2e).
- The trust-page wording (five folders, "the HUD benchmark file") is on the owner's UAT list.

## Self-Check: PASSED

- `load.ts`, `load.test.ts` exist; commits `18b30fb6` and `75c690bd` exist.
