---
phase: 27-gates-and-records-foundation
plan: 11
subsystem: supply-chain
tags: [DEBT-15, dependabot]
requires: [27-10]
provides:
  - tailwind-variants major-version hold in dependabot.yml with its test pin
  - Dependabot PRs #21 and #13 closed with recorded reasons
key-files:
  modified:
    - .github/dependabot.yml
    - scripts/supply-chain.test.ts
    - scripts/dependabot-config.test.ts
    - docs/RUNBOOK.md
    - .planning/milestones/v1.2-phases/19-js-budget-accuracy-headroom/19-REVIEW.md
requirements-completed: []
completed: 2026-12-20
---

# Phase 27 Plan 11: Close the two dead Dependabot PRs Summary

PRs #21 and #13 are closed with reasons, and tailwind-variants majors are held. Three Dependabot PRs remain open: #29, #25, #11.

## Tasks

| Task | Commit | Result |
| ---- | ------ | ------ |
| Re-list open PRs (D-01) | `f82703b5` | The open set was exactly #29, #25, #21, #13, #11. |
| Hold tailwind-variants majors | `031eb305` | Ignore entry plus `TOOLCHAIN_MAJOR_IGNORES` pin in one commit; RUNBOOK names the package because `runbook.test.ts` requires it. |
| Phase 19 IN-03 | `b8f109f6` | One-line test tightening, with a mutation check that turned it red. |
| Close #21 (D-03, D-04) | n/a | Closed 2026-12-20T19:23:09Z after owner approval. v4 removes `twMergeConfig`; `svelte-check` fails at three call sites. |
| Close #13 (D-03, D-04) | n/a | Closed 2026-12-20T19:23:12Z after owner approval. Obsolete: the repo is on adapter-static 4.0.1. |

## Verification

- `scripts` vitest project: 1,735 of 1,735 passed.
- `pnpm lint`: 0 errors, 1 existing warning in an untouched file.
- `pnpm lint:workflows` lints for real: it uses `.tools/actionlint.exe` (1.7.12) and exits 1 when no binary resolves. A silent exit 0 means nothing was found.

## Deviations

- `docs/RUNBOOK.md` was edited outside the plan's file list because a pinned test requires every major-ignored dependency to be named there.
- The executor reverted its mutation check with `git checkout` on one file. The tree was clean afterwards.
- The closes were performed by the orchestrator after the owner's approval, not by the executor.

## Not verified

- The three commits of this plan are local. The ignore entry takes effect for Dependabot only once it is on `main`.
- Closing #21 before the ignore is pushed relies on Dependabot not reopening a PR for a version whose PR was closed.

## Self-Check: PASSED
