---
phase: 21-site-docs-rollback-drill
plan: 02
subsystem: testing
tags: [audit, vitest, vite, supply-chain, records]
requires:
  - phase: 21-01
    provides: privacy contact and extension Releases links
provides:
  - audit exception list equal to the live advisories (deepmerge only)
  - lane manifest and sibling base configs imported with extensions (no native config loader warning)
  - guard comments citing the installed Vitest 5.1.2 / Playwright 1.65.1
  - scripts/stale-records.test.ts oracles (stale exception, extension sweep, no 4.1.12 text)
affects: [21-03, 21-07]
key-files:
  created: [scripts/stale-records.test.ts]
  modified: [scripts/lib/audit-exceptions.mjs, pnpm-workspace.yaml, vitest.config.ts, tooling/vitest/lanes.ts, scripts/lib/test-lane-rules.mjs, 13 vite/vitest config files]
key-decisions:
  - "Extension sweep covers every relative import in tracked config files, not just the lane manifest, because the serial configs' sibling-base imports triggered the same warning"
requirements-completed: [DOCS-03]
duration: ~25min
completed: 2026-12-08
---

# Phase 21 Plan 02: Stale records Summary

Removed the stale minimatch audit exception from both records, imported every Vite/Vitest config dependency with its extension (loader warning gone from a full unit run), and re-cited the three guard comments against the installed Vitest 5, with three mutation-proved oracles.

## Commits
- a9593f5 chore(21-02): remove stale minimatch audit exception
- 30bc98d style(21-02): restore trailing newline in pnpm-workspace.yaml
- b929d26 chore(21-02): import the lane manifest with its .ts extension
- 0e31df3 chore(21-02): add extension to the serial configs' base config imports

## Results
- `pnpm audit:deps` exits 0, "No known vulnerabilities found"; ignore list = 1 id (GHSA-gcqx-w48m-w2h4), equal to the 1 recorded exception. pnpm does not print an ignored count; `--json` reports 0 advisories.
- Full `pnpm test:unit`: 380 files, 7635 tests passed. Loader-warning grep count: 8 before the sibling-import fix, 0 after (log .tools/21-02-unit.log).
- `pnpm check` exit 0 (0 errors both apps); `pnpm lint` exit 0 (the one pre-existing GenerationPanel warning). No tsconfig change was needed for .ts specifiers.

## Vitest claims checked (installed 5.1.2, Playwright 1.65.1)
- Defaults test 5000/15000, hook 10000/30000 (`resolved.browser.enabled ? ... `), poll/waitFor timeout 1000: read in node_modules/vitest/dist chunks. Playwright test 30000, expect 5000: read in playwright lib.
- VITEST_MAX_WORKERS overrides fileParallelism:false: resolver sets maxWorkers 1 for fileParallelism false, then the env var overwrites it (source order). Probe with two 1.5 s files: 3.42 s serial vs 1.69 s with VITEST_MAX_WORKERS=2. Confirmed.

## Mutation proofs (D-21), each restored cmp-identical
1. Minimatch exception re-added to both records: stale-records red; supply-chain stayed green (as predicted).
2. .ts stripped in packages/core/vitest.config.ts: lane import oracle red.
3. "Vitest 4.1.12" restored in vitest.config.ts: citation oracle red.
4. Extra: extension removed from scripts/vitest.serial.config.ts sibling import: relative-import oracle red.

## Deviations
- [Rule 1 - Bug] Task 1 edit left pnpm-workspace.yaml without a trailing newline (prettier/lint red); fixed in 30bc98d.
- [Rule 1 - Bug] First full unit run still showed 8 loader warnings from the four serial configs' sibling-base imports (not in the plan's lane-import wording); fixed in 0e31df3 with a broadened oracle (the oracle was added after the fix; red demonstrated by mutation 4 and by the 8-line log).
- Oracle for stale-records Task 1 was red before the edit as planned.

## Not verified
- Warning absence in a separate `svelte-kit sync` run: not run; the full unit run (which loads every config) is clean.

## Self-Check: PASSED
Commits a9593f5, 30bc98d, b929d26, 0e31df3 exist; stale-records.test.ts exists; working tree clean apart from planning files.
