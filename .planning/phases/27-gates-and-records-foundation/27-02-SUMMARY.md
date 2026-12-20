---
phase: 27-gates-and-records-foundation
plan: 02
subsystem: build-gates
tags: [budget-oracle, tolerance-0, headroom, tracker, DEBT-10, WR-02, WR-03, WR-04]
requires: [27-01]
provides:
  - TRANSFER_TOLERANCE_BYTES = 0 (exact oracle vs browser comparison)
  - HEADROOM_BYTES, TRACKER_MAX_GZ, findTrackerGz exports in scripts/assert-budget.mjs
  - tracker-inclusive headroom rule in the Node gate and the browser spec
  - route loop in js-transfer.ts derived from the build and CROSS_CHECK_* lists
affects: [27-04]
key-files:
  modified:
    - scripts/lib/transfer-compare.mjs
    - scripts/transfer-compare.test.ts
    - scripts/assert-budget.mjs
    - scripts/assert-budget.d.mts
    - scripts/assert-budget.test.ts
    - scripts/public-pages.test.ts
    - apps/web/tests/e2e/helpers/js-transfer.ts
    - apps/web/tests/e2e/budget-transfer.spec.ts
    - apps/web/tests/e2e/budget-transfer.configured.spec.ts
    - apps/web/tests/e2e/fair-housing-checker.spec.ts
    - docs/RUNBOOK.md
requirements-completed: []
completed: 2026-12-19
---

# Phase 27 Plan 02: Tolerance 0, tracker-inclusive headroom, derived route list Summary

The browser cross-check now compares exactly (tolerance 0), the Node gate counts the analytics tracker chunk against the 58 KB line and caps it at 1,024 B gz, and the e2e route loop is derived rather than a literal. DEBT-10 is not marked complete (it finishes after 27-04).

## Tasks

| Task | Commit | Result |
| ---- | ------ | ------ |
| 1 WR-02 tolerance 0 + prose | 4819a886 | default tolerance 0, 902 B undercount rejected, RUNBOOK and comments rewritten |
| 2a WR-03 Node tracker size and headroom | 71d73d25 | `findTrackerGz`, `TRACKER_MAX_GZ`, `HEADROOM_BYTES`; 3 planted tests |
| 2b WR-04 derived list, one headroom source | ea11d0ee | js-transfer.ts derives routes inside `budgetTransferTests`, specs drop the `2048` arg, public-pages.test.ts imports the lists |
| 3 root-build tolerance 0 confirmation | (no files) | see below |

## Verification

- `pnpm exec vitest run --project scripts scripts/assert-budget.test.ts scripts/transfer-compare.test.ts scripts/public-pages.test.ts`: 3 files, 75 tests passed. assert-budget.test.ts alone: 38 passed.
- `pnpm check`: 0 errors (extension 1067 files, web 3325 files). eslint and prettier clean on touched files.
- Root-build Playwright (`pnpm --filter web exec playwright test --project=root --workers=2 tests/e2e/budget-transfer.spec.ts`): 13 passed. Per-route diff 0 B on all eleven cross-checked routes (oracle = browser): extension/ 52782, feedback/ 56591, for-agents/ 57452, for-investors/ 57576, for-renters/ 57559, tools/affordability/ 58918, tools/cap-rate/ 58403, tools/cash-on-cash/ 58580, tools/dscr/ 58546, tools/ 52633, trust/ 54678. The derived-list guard test (derived list equals `CROSS_CHECK_ROUTES`) passed.
- `node scripts/assert-budget.mjs apps/web/build --require-tools`: exit 0, 12 gated routes pass (tightest tools/affordability/ 57.5 KB = 58918 B, under the 59392 B line).
- `node scripts/assert-budget.mjs apps/web/build-configured --require-tools`: exit 1 by design, tracker 859 B gz counted. Exact output:
  - tools/affordability/: initial JS 59127 B + tracker 859 B, over the 59392 B line by 594 B
  - tools/cap-rate/: 58592 B + 859 B, over by 59 B
  - tools/cash-on-cash/: 58768 B + 859 B, over by 235 B
  - tools/dscr/: 58735 B + 859 B, over by 202 B
  - all other configured routes pass (feedback 55.5, for-* 56.3-56.5, trust 53.6, extension 51.7, tools/ 51.6, checker 52.3 KB). Figures match the research (594/59/235/202). Plan 27-04 resolves this; limits were not touched.
- The configured Playwright project was not run (it would hit the same four headroom failures; deferred to 27-04).

## Deviations from Plan

None in scope. Notes:
- The configured-build Node failure is the expected consequence stated in the plan, not a regression.
- The headroom error in `checkBudget` is a single "over the headroom line" error per route (the 58 KB line is stricter than, and subsumes, the 60 KB check once the tracker is added); a route whose oracle alone exceeds 60 KB keeps the original "exceeds the 60 KB budget" error.
- Pre-existing uncommitted `.planning/REQUIREMENTS.md` and `.planning/config.json` changes were not staged.

## Known Stubs

None.

## Threat Flags

None.

## Self-Check: PASSED

Commits 4819a886, 71d73d25, ea11d0ee exist; modified files present.
