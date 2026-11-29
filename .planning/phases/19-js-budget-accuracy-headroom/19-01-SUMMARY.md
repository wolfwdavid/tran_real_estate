---
phase: 19-js-budget-accuracy-headroom
plan: 01
subsystem: build-tooling
tags: [budget, oracle, kit3, vitest]
requires: []
provides:
  - corrected initialJs closure walk (nodes 0, 1, node_ids, static imports)
  - compareTransfer pure comparator
affects: [19-05]
key-files:
  created:
    - scripts/assert-budget.d.mts
    - scripts/lib/transfer-compare.mjs
    - scripts/lib/transfer-compare.d.mts
    - scripts/transfer-compare.test.ts
  modified:
    - scripts/assert-budget.mjs
    - scripts/assert-budget.test.ts
requirements-completed: [BUDGET-01]
duration: 10min
completed: 2026-11-29
---

# Phase 19 Plan 01: JS budget oracle correction Summary

The JS budget oracle now counts the Kit 3 boot closure (root layout, root error node, boot-script node_ids, static-import closure) and fails closed on an unrecognised layout; a pure comparator rejects oracle/transfer drift beyond 1,024 B.

## Tasks

1. Corrected oracle, Kit-3 fixtures, new tests: c224a55
2. compareTransfer with tolerance tests: 49b574a

## Verification

- `pnpm exec vitest run --project scripts scripts/assert-budget.test.ts`: 20 passed (13 existing + 7 new)
- `pnpm exec vitest run --project scripts`: 41 files, 1364 tests passed
- prettier --check scripts and eslint scripts: clean
- BUDGET_BYTES line and CLI block untouched (diff has no argv, require-tools or BUDGET_BYTES lines)

## Mutation check (BUDGET-01)

Old oracle saved from `git show HEAD:scripts/assert-budget.mjs` to `.tools/p19/assert-budget.old.mjs` (gitignored). Fixture: nodes/1 statically imports a 200 KB random chunk absent from every modulepreload.
- OLD checkBudget: errors `[]`, route figure 120 B (undercount passes)
- NEW checkBudget: `tools/x/index.html: initial JS 200.3 KB gz exceeds the 60 KB budget`

## Deviations

None. The entry/app matcher accepts both hashed (`app.<hash>.js`) and unhashed (`app.js`) names so the fixtures and real builds both work. `gzSum` was split into `resolveRef` + `gzFiles` so the closure walk reuses the same containment checks.

## Self-Check: PASSED
