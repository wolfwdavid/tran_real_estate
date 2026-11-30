---
phase: 19-js-budget-accuracy-headroom
plan: 05
subsystem: e2e-budget
tags: [budget, playwright, transfer, headroom]
requires: [19-01, 19-03, 19-04]
provides:
  - measureJs helper and budgetTransferTests registrar
  - root and configured cross-check specs with the 2,048 B headroom assertion
key-files:
  created:
    - apps/web/tests/e2e/helpers/js-transfer.ts
    - apps/web/tests/e2e/budget-transfer.spec.ts
    - apps/web/tests/e2e/budget-transfer.configured.spec.ts
requirements-completed: [BUDGET-01, BUDGET-02]
completed: 2026-11-30
---

# Phase 19 Plan 05: Browser cross-check Summary

Two specs (10 tests each: nine gated routes plus the landing) compare the oracle with the gzip-9 sum of the decoded .js bodies a fresh Chromium context fetches (service worker blocked), and assert every gated route is at most BUDGET_BYTES minus 2,048 B and the landing is under BUDGET_BYTES. Waits are events only (load, the error node chunk and tracker chunk responses, networkidle).

## Results (bytes, oracle vs browser, diff 0 on every route and build)

Root (no analytics variables): feedback/ 56806, for-agents/ 57652, for-investors/ 57722, for-renters/ 57719, tools/ 52270, affordability 58951, cap-rate 58461, cash-on-cash 58630, dscr 58601.
Configured: feedback/ 57022, for-agents 57887, for-investors 57958, for-renters 57955, tools/ 52445, affordability 59114, cap-rate 58622, cash-on-cash 58798, dscr 58765.
Root built WITH analytics variables (tracker present, allowance applied): feedback/ 56949, for-agents 57794, for-investors 57863, for-renters 57862, tools/ 52406, affordability 59093, cap-rate 58604, cash-on-cash 58773, dscr 58743, all diff 0. Limit is 59,392 B (58 KB); the tightest is affordability on configured at 59114.

Tracker rule: the one chunk containing the string "/api/send" (configured build: chunks/CJG5g8Gp.js, 1509 B raw). It is awaited, asserted fetched and at most 1,024 B gz, and subtracted from the measured figure. Absent on a root build without analytics variables, where no allowance applies.

## Verification

- `playwright test budget-transfer.spec --project=root`: 10 passed (root without analytics vars, and again with them).
- `playwright test budget-transfer.configured --project=configured`: 10 passed.
- `playwright test analytics --project=configured`: 5 passed (no beacon pollution).
- `pnpm check`: 0 errors. eslint and prettier on the three files: clean. grep for retries/toPass/waitForTimeout/setTimeout: 0 in all three files. Full `pnpm lint` not run (pre-existing `.tools/p19/`).
- No network aborts, no reruns.

## Mutation check (finding)

Run in the scratchpad against a copy of assert-budget.mjs with the node 0 and 1 additions removed (repo untouched). After plan 04's grouping, nodes 0 and 1 are only 902 B gz, so the mutant diff is 902 B on every route (cash-on-cash: oracle 58773 vs mutant 57871), which is INSIDE the 1,024 B tolerance. The plan expected about 3 KB (the pre-grouping gap), so this specific mutant is no longer caught. The tolerance was not changed. The specs still fail on any gap above 1,024 B (the earlier error-node gap of 3.07 KB, any slider chunk), but the node 0/1 omission alone is now below detection. Owner may want a tighter tolerance (for example 512 B, since observed diff is 0) in a follow-up; not done here per the rules.

## Deviations

- Specs are thin wrappers; the shared test registration lives in `budgetTransferTests` in the helper (the plan listed only measureJs). Test titles therefore cite the helper file.
- Cleanup of beacons uses the collector reset in beforeEach/afterEach; on a root build with the owner's real analytics host the beacons go to that host and cannot be removed (same as other root specs).

## Self-Check: PASSED
