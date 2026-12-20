---
phase: 27-gates-and-records-foundation
plan: 10
subsystem: release
tags: [DEBT-15, gates, push]
requires: [27-09]
provides:
  - The hardened budget, ledger and README gates on main and deployed
  - Push and watch record in 27-DEPENDABOT-LOG.md
key-files:
  created:
    - .planning/phases/27-gates-and-records-foundation/27-DEPENDABOT-LOG.md
  modified:
    - scripts/human-uat-ledger.test.ts
requirements-completed: []
completed: 2026-12-20
---

# Phase 27 Plan 10: Gate run and push of the hardened gate Summary

The Phase 27 gate work is on `main` and live at `d7992400`, after one failed ci run and a one-test fix.

## Tasks

| Task | Commit | Result |
| ---- | ------ | ------ |
| 1. Pre-push gate run | `25706822` | Every gate exited 0 locally: 8,768 unit tests, Playwright root 1,343, sub 1,322 (17 skipped by design), configured 57, extension 13 + 7, budget, csp, seo, audit. |
| 2. Owner push approval | n/a | Approved 2026-12-20 (push 1), and again for the fix (push 2). |
| 3. Push and watch | `d7992400` | Push 1 failed ci at `pnpm test:unit`; push 2 passed ci 50660604349, deploy, and live-smoke 50664035563; `version.json` = `d7992400`. |

## What went wrong

The local gate run was green but ci run 50618153044 failed on all three build jobs. One new ledger test stubbed `isShallow` to false and still called real `git cat-file`; ci checks out at depth 1, where the ledger's commits do not exist. The hard stop in this plan worked as written (all local gates were green); the gap is that a full local clone cannot reproduce a shallow-clone failure.

The fix (`d7992400`) stubs the lookup in that test. It was verified against a real depth-1 clone before the second push.

## Deviations

- A code fix was made inside this plan (one test, `scripts/human-uat-ledger.test.ts`), outside its `files_modified`. It was needed to get the approved push green.
- Two pushes, each with its own owner approval and a clean `pnpm audit:deps`.
- The push and the watch were run by the orchestrator, not an executor.

## Not verified

- `pnpm lint:workflows` exited 0 locally but printed nothing and `actionlint` is not on PATH, so it may have skipped. No workflow file changed in this push. Plans 27-12 and 27-13 change workflow files and must not rely on the local run of this check.
- A future test that depends on git history will pass locally and can fail in ci the same way. No guard exists for that; a local `--depth 1` run of the scripts project would catch it.

## Self-Check: PASSED
