---
phase: 27-gates-and-records-foundation
plan: 13
subsystem: supply-chain
tags: [DEBT-15, dependabot, github-actions]
requires: [27-12]
provides:
  - Dependabot PR #25 merged on fresh gate runs and verified live
key-files:
  modified:
    - .github/workflows/ci.yml
    - .github/workflows/extension-release.yml
    - .github/workflows/live-smoke.yml
requirements-completed: []
completed: 2026-12-20
---

# Phase 27 Plan 13: Dependabot #25 Summary

PR #25 (`actions/setup-node` 7.1.0 to 7.2.0) is merged as `2684f4cb` and live, on a fresh gate run whose base equalled main, with one owner approval for the merge (D-03, D-04).

## Tasks

| Task | Result |
| ---- | ------ |
| Facts | Four `uses:` lines in three workflow files. The pinned SHA equals the commit the upstream `v7.2.0` tag points to. The old red check was an `audit:deps` failure from 2026-12-10, unrelated to the change. |
| Rebase | Dependabot rebased the branch itself after #11 merged (head `4c3366ba`, base `1c418eea`). The owner-approved `@dependabot rebase` comment was redundant. |
| Fresh ci | Run 50674138332 passed on all three builds. |
| Merge (owner approved) | Squash-merged as `2684f4cb`. |
| Watch | ci 50686390068 passed, deploy succeeded, live-smoke 50688851793 passed, `version.json` = `2684f4cb`. |

## Deviations

- The plan ran inline in the orchestrator, not in an executor.
- One redundant public comment was posted on the PR. Check the PR's base before asking for a rebase next time.

## Not verified

- `extension-release.yml` changed and only runs on an `ext-v*` tag, so it has not run with the new action version. Phase 33 exercises it.

## Self-Check: PASSED
