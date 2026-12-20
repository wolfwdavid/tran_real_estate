---
phase: 27-gates-and-records-foundation
plan: 01
subsystem: build-gates
tags: [budget-oracle, fail-closed, DEBT-10, WR-01, WR-04, WR-05]
requires: []
provides:
  - fail-closed Kit boot parsing in scripts/assert-budget.mjs
  - CROSS_CHECK_ROUTES, CROSS_CHECK_EXEMPT, routeSetErrors, payloadChunkErrors exports
affects: [27-02, every later v1.4 phase that runs pnpm budget:assert]
tech-stack:
  added: []
  patterns: [planted-failure tests with tmpdir fixtures, mutation proof against a real build]
key-files:
  created: []
  modified:
    - scripts/assert-budget.mjs
    - scripts/assert-budget.d.mts
    - scripts/assert-budget.test.ts
    - apps/web/vite.config.ts
key-decisions:
  - "Kit page detection uses the inline boot script (__sveltekit_x =) body; node_ids is searched only inside that body"
  - "routeSetErrors runs only with --require-tools; payloadChunkErrors always runs; neither is called from checkBudget so existing fixtures stay valid"
requirements-completed: [DEBT-10]
duration: 20 min
completed: 2026-12-19
---

# Phase 27 Plan 01: Budget oracle fail-closed hardening Summary

The budget oracle now throws instead of reporting a low PASS when it cannot parse a Kit page (WR-01), fails when the hard-budget route set drifts from the browser cross-check list (WR-04), and fails when Kit's payload module is merged into the shell chunk (WR-05). The 60 KB limit and 58 KB headroom are unchanged.

## Tasks

| Task | Commit | Result |
| ---- | ------ | ------ |
| 1 WR-01 fail-closed boot parsing | d5e38870 | Backtick import followed, quoted `"node_ids"` parsed, missing app chunk and missing node_ids throw; 4 planted tests |
| 2 WR-04 + WR-05 exported checks wired into CLI | 432eb1db | `routeSetErrors`, `payloadChunkErrors`, exempt/cross-check lists, typed exports; 8 planted tests |
| 3 Anchor shell-split regex + mutation proof | a9d5fbb1 | Regex anchored to real file names; per-route figures identical before and after |

## Verification

- `pnpm exec vitest run --project scripts scripts/assert-budget.test.ts`: 35 passed (working form of the command; `--project scripts` is accepted).
- `pnpm exec vitest run --project scripts` (whole scripts project): 54 files, 1718 tests passed.
- WR-01 plants run against the pre-change `assert-budget.mjs` (restored from `git show HEAD:`): all 4 failed; against the new code all pass.
- Before/after `pnpm budget:assert` tables (0.1 KB precision, root and configured builds) are identical after the regex anchoring and a full rebuild of all three builds.
- Mutation proof (WR-05): making `name()` return `shell` for the Kit payload module, `pnpm build:root`, then `node scripts/assert-budget.mjs apps/web/build --require-tools` printed `Budget assertion failed (1): - Kit payload module is not its own chunk (see vite.config.ts shell group)` and exited 1 (build emitted `payload.CBiJv8ZB.js` not referenced by `start.*.js`). The mutation was reverted by hand (`grep -c kit-payload apps/web/vite.config.ts` = 1 again; `git status` shows no vite.config.ts change), all three builds were rebuilt, and `pnpm budget:assert` exited 0 with the same table (payload chunk back to `payload.DSmR2FwN.js`).
- prettier and eslint clean on scripts/ and apps/web/vite.config.ts.
- `node scripts/assert-budget.mjs apps/web/build --require-tools` and the configured build both exit 0 on the healthy builds (12 gated routes, 5 reported).

## Deviations from Plan

None - plan executed as written. Notes:
- The static-import regex in the closure walk already included backtick, so only the boot-script `import(...)` regex needed the change.
- The "`?? []`" acceptance grep forced `|| []` for the legitimate empty-ids case (node_ids: []), which is an empty list, not a missing key.
- Byte-exact before figures were not captured (the oracle prints 0.1 KB); identical output plus an unchanged payload chunk hash is the evidence that nothing moved.
- Not touched: `.planning/config.json` (pre-existing uncommitted change left alone). The js-transfer.ts GATED list still has its literal; it is wired to the oracle in plan 27-02.

## Known Stubs

None.

## Threat Flags

None.

## Self-Check: PASSED

Commits d5e38870, 432eb1db, a9d5fbb1 exist; modified files verified present.
