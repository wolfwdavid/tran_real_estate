---
phase: 27-gates-and-records-foundation
plan: 14
subsystem: supply-chain
tags: [DEBT-15, dependabot]
requires: [27-13]
provides:
  - Dependabot PR #29 merged whole on fresh gate runs and verified live
  - Final disposition table for every Dependabot PR open at phase start
key-files:
  modified:
    - package.json
    - apps/web/package.json
    - apps/extension/package.json
    - pnpm-lock.yaml
requirements-completed: [DEBT-15]
completed: 2026-12-21
---

# Phase 27 Plan 14: Dependabot #29 and final disposition Summary

PR #29 (22 minor and patch updates) is merged whole as `ae17e500` and live, with Svelte held at 5.58.0. Every Dependabot PR open at phase start is merged or closed with a recorded reason (D-01 to D-05).

## Tasks

| Task | Result |
| ---- | ------ |
| Facts and Svelte hold (D-05) | Four files, 22 bumps. `svelte@5.58.0` installed, no peer warnings. |
| Full gates on the tree that lands (D-02) | Local worktree of the PR merged with main: builds, budget, csp, seo, check, lint, banned, ui:guard, audit all exit 0. Every gated route is 95 to 134 B smaller. |
| Rebase | Owner approved a Dependabot rebase; Dependabot did not act in 40 minutes. Owner chose `gh pr update-branch`; new head `e70b7abe`. |
| Fresh ci | Run 50709884058 passed on all three builds. |
| Merge (owner approved, D-04) | Squash-merged as `ae17e500`. |
| Watch | ci 50716552991 passed, deploy succeeded, live-smoke 50719257819 passed, `version.json` = `ae17e500`. |
| Final disposition table | In `27-DEPENDABOT-LOG.md`: #23 and #21 and #13 closed, #11 and #25 and #29 merged. |

## Deviations

- The plan ran inline in the orchestrator, with one executor for the worktree measurement.
- The branch was updated with `gh pr update-branch` instead of a Dependabot rebase, on the owner's choice, after Dependabot ignored the request.
- The worktree unit run had 2 failures out of 8,389, both tests that look for `.git/hooks`. They were not re-run in the main checkout; ci's unit step on the same tree passed.

## Not verified

- No visual comparison of the site before and after the dependency bumps. The browser suites, axe checks and the live smoke passed.
- `CLAUDE.md` still lists the old versions in its stack table (for example SvelteKit 3.4.1, Vite 8.4.0, Playwright 1.65.1). It was not edited.
- #30 was opened by Dependabot during the phase and is undecided.
- `index.html` is not a gated route and sits 165 B under 60 KB with the tracker on the configured build.

## Self-Check: PASSED
