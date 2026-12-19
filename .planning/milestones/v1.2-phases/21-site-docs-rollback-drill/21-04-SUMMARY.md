---
phase: 21-site-docs-rollback-drill
plan: 04
subsystem: ci
tags: [github-actions, pages, rollback, retention]
requires: [21-03]
provides:
  - "retention-days: 7 on the Upload Pages artifact step (D-22)"
affects: [21-06]
key-files:
  modified:
    - .github/workflows/ci.yml
    - scripts/workflow-gate.test.ts
    - scripts/runbook.test.ts
    - docs/RUNBOOK.md
decisions:
  - "Pages artifact kept 7 days so a deploy-only re-run works for a week"
metrics:
  completed: 2026-12-08
  tasks: 2
  files: 4
---

# Phase 21 Plan 04: Pages artifact retention Summary

The Upload Pages artifact step in ci.yml now sets `retention-days: 7`, pinned by a new workflow-gate test and by runbook.test.ts, with the RUNBOOK re-run paragraph moved from 1 day to 7 days in the same commit (7e391b0).

## What changed

- The pinned `upload-pages-artifact` action.yml (fc324d3) declares a `retention-days` input (default 1), read before editing.
- `uses:` count stays 8; `include-hidden-files: true` kept.
- RUNBOOK: only "within 1 day" and "retention-days: 1" changed; the full rewrite is plan 21-06.

## Verification

- Edited tests were red before the ci.yml and RUNBOOK edits (2 failed), green after (4 files, 123 tests).
- Mutation proofs (each 1 failed / 79 passed, restores cmp-identical): retention line deleted, set to 1, RUNBOOK token reverted to 1.
- `node scripts/actionlint.mjs` 0; `pnpm lint` 0 errors (1 pre-existing warning); `pnpm check` 0 errors; full `pnpm test:unit` 381 files, 7642 tests passed.

## Deviations from Plan

None - plan executed as written.

## Self-Check: PASSED
