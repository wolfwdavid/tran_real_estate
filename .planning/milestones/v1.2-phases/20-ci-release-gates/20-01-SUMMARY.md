---
phase: 20-ci-release-gates
plan: 01
subsystem: ci-release-gates
tags: [actionlint, release-gate, github-api, fail-closed]
requires: []
provides:
  - versionVerdict helper (CI-fatal actionlint version mismatch)
  - checkCiGreen and ci-status subcommand (EXT-10 gate logic, not yet wired into a workflow)
affects: [20-02, 20-03, 20-04]
tech-stack:
  added: []
  patterns: [pure verdict helper, injected fetchImpl matrix]
key-files:
  created:
    - scripts/lib/actionlint-version.mjs
    - scripts/actionlint.test.ts
  modified:
    - scripts/actionlint.mjs
    - scripts/extension-release-checks.mjs
    - scripts/extension-release-checks.test.ts
key-decisions:
  - "Only event=push runs on main for the exact tagged SHA count (orchestrator tightening of D-10); failure message says ci only runs for the tip commit of a push"
requirements-completed: []
duration: ~15min
completed: 2026-12-08
---

# Phase 20 Plan 01: Script-level CI gates Summary

A pure `versionVerdict` makes an actionlint version mismatch fatal under CI (warning locally), and `checkCiGreen` plus a `ci-status` CLI branch give the release workflow a fail-closed, no-polling check that the tagged commit has a green push-triggered `ci` run on main.

## Commits
- b422051 feat(20-01): actionlint version verdict (helper, wiring, 6 tests)
- df3adae feat(20-01): checkCiGreen and ci-status (20 new test cases; file now 53 tests)

## Verification
- `pnpm vitest run scripts/actionlint.test.ts scripts/live-smoke-gate.test.ts scripts/extension-release-gate.test.ts`: 3 files, 62 passed
- `pnpm vitest run scripts/test-lanes.test.ts scripts/test-lane-rules.test.ts`: 216 passed (no registration needed)
- `pnpm vitest run scripts/actionlint.test.ts scripts/extension-release-checks.test.ts scripts/live-smoke-gate.test.ts scripts/extension-release-gate.test.ts scripts/no-network.test.ts`: 5 files, 118 passed
- `node scripts/actionlint.mjs`: exit 0; prettier --check clean on all touched files
- No polling (`setTimeout`/`setInterval`/`continue-on-error` absent); `ci-status` appears 3 times in the .mjs
- Full `pnpm test:unit` not run (no workflow file touched; D-16 applies before the push in 20-06)

## Mutation proofs (D-15), each restored and `cmp`-identical
1. helper `fail` turned into `warn`: actionlint.test.ts 2 failed / 4 passed
2. `conclusion === 'success'` -> `!== 'failure'`: 2 failed
3. dropped `event === 'push'` re-check: 2 failed
4. dropped `total_count > runs.length` check: 1 failed

## Deviations from Plan
- Added one extra check (token never appears in problem strings) and a path-escape repo case; both are within the threat model (T-02, T-03). Otherwise executed as written.

## Known Stubs
None.

## Threat Flags
None.

## Self-Check: PASSED
