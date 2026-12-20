---
phase: 27-gates-and-records-foundation
plan: 12
subsystem: supply-chain
tags: [DEBT-15, dependabot, github-actions]
requires: [27-11]
provides:
  - Dependabot PR #11 merged on fresh gate runs and verified live
key-files:
  modified:
    - .github/workflows/ci.yml
    - .github/workflows/extension-release.yml
    - .github/workflows/live-smoke.yml
requirements-completed: []
completed: 2026-12-20
---

# Phase 27 Plan 12: Dependabot #11 Summary

PR #11 (`pnpm/action-setup` 6.1.0 to 6.1.1) is merged as `1c418eea` and live, on a fresh gate run and with one owner approval for the rebase and one for the merge (D-03, D-04).

## Tasks

| Task | Result |
| ---- | ------ |
| Facts | One `uses:` line in three workflow files. The pinned SHA equals the commit the upstream `v6.1.1` tag points to. |
| Rebase (owner approved) | New head `9267a760` on `d7992400`; ci run 50669421336 passed on all three builds. |
| Merge (owner approved) | Squash-merged as `1c418eea`. |
| Watch | ci 50673910613 passed, deploy succeeded, live-smoke 50677208658 passed, `version.json` = `1c418eea`. |

## Deviations

- The plan ran inline in the orchestrator, not in an executor.
- The fresh ci run was one push behind main at merge time (four non-overlapping files). The owner chose to merge without a second rebase; the post-merge ci run covered the combined tree.
- The first merge call was rejected because the head-match guard was given a malformed commit id. Nothing changed; the second call used the exact verified head.

## Not verified

- The workflow change was linted by ci, not by a separate local `pnpm lint:workflows` run on the PR branch.
- `extension-release.yml` also changed and only runs on an `ext-v*` tag, so that workflow has not run with the new action version. Phase 33 exercises it.

## Self-Check: PASSED
