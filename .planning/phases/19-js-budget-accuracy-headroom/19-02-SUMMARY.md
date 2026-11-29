---
phase: 19-js-budget-accuracy-headroom
plan: 02
subsystem: infra
tags: [dependabot, svelte, supply-chain]
requires: []
provides:
  - Dependabot ignore for svelte >=5.58.1, pinned by a test
affects: [19-06]
tech-stack:
  added: []
  patterns: [read-as-text config pin test]
key-files:
  created: [scripts/dependabot-config.test.ts]
  modified: [.github/dependabot.yml, scripts/supply-chain.test.ts, docs/RUNBOOK.md]
key-decisions:
  - "Svelte held at 5.58.0 or lower via a version-bounded Dependabot ignore (D-01); no Svelte version in any package.json changed"
requirements-completed: [BUDGET-03]
duration: 10min
completed: 2026-11-29
---

# Phase 19 Plan 02: Svelte Dependabot hold Summary

Dependabot now ignores svelte `>=5.58.1`, and a read-as-text test fails if the entry is removed.

## Task 1: svelte ignore entry and pin test (477efa5)

- Added the `svelte` ignore entry (with a one-line reason comment) to the npm ignore list in `.github/dependabot.yml`.
- Added `scripts/dependabot-config.test.ts` (3 tests: entry present, inside the npm ignore block, pnpm and @types/node entries remain).
- Prettier drift: not touched here; handled in plan 06 as planned.

## Deviations from Plan

**1. [Rule 1 - Bug] Existing tests broken by the new ignore entry**
- **Found during:** Task 1 full scripts run
- **Issue:** `supply-chain.test.ts` asserted exactly 2 ignore entries; `runbook.test.ts` requires RUNBOOK's Dependabot section to name every ignored dependency.
- **Fix:** Entry count now `TOOLCHAIN_MAJOR_IGNORES.length + 1` with a comment; added a short `svelte` hold paragraph to the RUNBOOK Dependabot policy section.
- **Files modified:** scripts/supply-chain.test.ts, docs/RUNBOOK.md
- **Commit:** 477efa5

## Verification

- `pnpm exec vitest run --project scripts`: 42 files, 1367 tests passed.
- Staged-file gitleaks and real-data guard passed in the commit hook.

## Self-Check: PASSED
