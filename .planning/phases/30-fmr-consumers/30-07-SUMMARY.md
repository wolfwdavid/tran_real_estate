---
phase: 30-fmr-consumers
plan: 07
subsystem: gates
tags: [budget, gate, validation, owner-checkpoint]
requires:
  - phase: 30-fmr-consumers
    provides: all Phase 30 surfaces (30-01 to 30-06)
provides:
  - before and after initial-JS table for the five touched routes
  - full gate green at the final code commit 9ab78bb6
  - owner approval of the phase, with two manual checks carried
affects: [33]
tech-stack:
  added: []
  patterns: [lazy wrapper exports from the data port keep on-demand loaders out of the eager chunk]
key-files:
  created: []
  modified:
    - apps/web/src/lib/data/index.ts
    - apps/web/src/lib/features/studio/snapshot/SnapshotFmrBlock.svelte
    - apps/web/src/lib/features/investor/analyzer/AnalyzerForm.fmr.browser.test.ts
    - apps/web/src/lib/features/renter/fair-rent/FairRentCheck.browser.test.ts
    - apps/web/src/lib/features/shared/fmr/fmr.ssr.test.ts
    - apps/web/tests/e2e/snapshot-builder.spec.ts
    - apps/web/tests/e2e/snapshot-print.spec.ts
    - .planning/phases/28-investor-depth/measure-initial-js.mjs
    - .planning/phases/30-fmr-consumers/30-BUDGET-BASELINE.md
    - .planning/phases/30-fmr-consumers/30-VALIDATION.md
key-decisions:
  - "Owner accepted the initial-JS growth above 2,048 B gz on investor/analyze, renter/listing and print/snapshot (AR-30-02 in 30-SECURITY.md)"
  - "Owner kept the caveat wording 'not a comparative market analysis or a professional valuation'; AGT-12 and the roadmap criterion were reworded to match"
  - "The 147 ZIPs listed as spanning in fmr.json but single in safmr.json keep showing their one Small Area figure"
requirements-completed: [DATA-10, DATA-11, DATA-12, AGT-12]
duration: about 4h including three gate runs
completed: 2026-12-26
---

# Phase 30 Plan 07: Bundle check, full gate and owner checkpoint Summary

The phase's bundle growth is measured, the full gate is green at the final code commit `9ab78bb6`, and the owner approved the phase on 2026-12-26 with the bundle growth accepted and the caveat wording kept.

## Tasks

| Task | Commits | Result |
|------|---------|--------|
| 1. Measure growth and fix leaks | aad4edfe, c486b3ee | Small Area and history loaders moved behind lazy wrappers in the data port (about 460 B saved); the measuring script takes its page list from `PAGES` |
| 2. Full gate, stage by stage | 5324cd5b, a7b999d1, c09d2fef, 1a494cff | 10 stale tests fixed; the HUD report table scrolls inside its own region at narrow widths; gate green at `a7b999d1` and again at `9ab78bb6` |
| 3. Owner checkpoint | (this commit) | Approved 2026-12-26 |

## Verification

Gate at `9ab78bb6`, all 20 stages exit 0: `check`, `lint`, `banned`, `ui:guard`, unit (446 files, 9,201 tests), three builds, `csp:assert`, `seo:assert`, `budget:assert`, Playwright `root` 1,396 passed, `sub` 1,374 passed and 18 skipped, `configured` 58 passed, `smoke:local` 132 on each of 3 targets, `guard`, `fixtures:check`, `hygiene:commits`, `secrets:canary`, `secrets:scan`.

Initial JS against the 30-01 baseline (root build, gz bytes): investor/analyze +3,251, renter/listing +3,215, agent/studio/snapshot +1,405, print/snapshot +3,177, trust +149. No counted file on the FMR routes contains history strings, `history.json` or `safmr.json`.

## Deviations from Plan

**1. Growth ceiling exceeded on three routes.** The 2,048 B planning ceiling is exceeded on investor/analyze, renter/listing and print/snapshot. The gated routes still pass `budget:assert`. The owner accepted the growth (AR-30-02).

**2. Code review ran before the checkpoint closed.** Six fixes (`f1b440ee` to `e73f7947`) landed after the first green gate, so the gate was run a third time in full.

**3. `copy.ts` and `tooling/vitest/lanes.ts` were not changed.** No history string leaked into the eager bundle and no new timing-sensitive unit test was added.

## Owner Checkpoint

- Approved on 2026-12-26: "approved, accept the bundle growth and keep the wording".
- The print-to-PDF check and the real-data Small Area check were not reported as done. They are recorded as not performed and carry to the Phase 33 owner UAT; they are not passes.

## Deferred

- Review notes IN-02, IN-03, IN-05, IN-06, IN-07 and IN-08 remain open.
- `pnpm audit:deps` runs with push approval. Nothing is pushed.

## Self-Check: PASSED

The commits listed exist; `30-BUDGET-BASELINE.md` and `30-VALIDATION.md` carry the final numbers.
