---
phase: 20-ci-release-gates
plan: 06
subsystem: ci-release-gates
tags: [ci, push, live-smoke, dependency-audit]
requires: [20-01, 20-02, 20-03, 20-04, 20-05]
provides:
  - Phase 20 gates live on main, proven by ci 48162908487 and live-smoke 48168194839
affects: [21-04, 21-05, 21-07]
key-files:
  created: []
  modified:
    - eslint.config.js
    - tasks/lessons.md
    - pnpm-lock.yaml
key-decisions:
  - "The pre-push proof includes pnpm audit:deps even when no dependency changed (lesson 2026-12-08)"
  - "The red dependency audit was fixed by squash-merging Dependabot PR #24 (owner decision), not by a hand-made lockfile change"
requirements-completed: [CI-01, CI-02, CI-03, EXT-10]
completed: 2026-12-08
---

# Phase 20 Plan 06: pre-push proof and delivery Summary

The four Phase 20 gates are on `main` and proven on the runner: `ci` 48162908487 is green on all
three legs with the new smoke step and the new actionlint steps, the deploy ran, and the chained
live-smoke 48168194839 is green. It took two `ci` runs: the first was red at the dependency audit for
a reason unrelated to the phase.

## Pre-push proof (at 6ec6c29, run by the orchestrator)

- `pnpm check`, `pnpm lint`, `pnpm banned`, `pnpm guard`, `pnpm ui:guard`, `pnpm fixtures:check`,
  `pnpm lint:workflows`: exit 0
- `pnpm hygiene:commits`: 1615 commits scanned, 0 with assistant attribution
- `pnpm secrets:scan`: no leaks
- `pnpm test:unit`: 378 files, 7611 tests passed (112 s)
- `pnpm build:root`, `build:sub`, `build:configured`: exit 0
- `pnpm smoke:local`: 119 passed on each of the three targets
- `pnpm csp:assert`, `pnpm seo:assert`, `pnpm budget:assert`: exit 0
- Not run locally: `pnpm audit:deps` (the miss below), the full E2E suite and the extension E2E (CI ran them)

## Delivery

| Event | Result |
|-------|--------|
| Push `b432ade..6ec6c29` (owner-approved) | `ci` 48158499782: **failure**. Root leg stopped at `pnpm audit:deps` on GHSA-3924-r96c-gp9w (minimatch 11.0.6 to 11.0.9, published after the last green main). `hygiene` green with `Install actionlint` and `Lint workflows`; `sub` and `configured` legs green with the `Smoke (local Pages emulator)` step. Deploy skipped; the chained live-smoke 48162386010 concluded skipped. |
| Squash-merge of Dependabot PR #24, minimatch 11.0.10 (owner-approved), `b79fc02` | `ci` 48162908487: **success** on `hygiene` and all three `quality` legs (audit, smoke, E2E), `deploy` success. |
| Chained live-smoke 48168194839 | **success**, 84 passed, no 429, not superseded. Live `_app/version.json` reports `b79fc02`. |

## What the runner proved

- CI-01: the smoke step passes on Linux on all three legs and sits before the Pages artifact upload.
- CI-02: the pinned actionlint installs from its checksum and lints every workflow on the runner. The
  runner's shellcheck raised nothing on the `run:` blocks.
- CI-03: `hygiene:commits` is in `verify` and the parity test is green in CI's unit run.
- EXT-10: the gate test is green in CI; `checkCiGreen` was also run read-only against the real GitHub
  API (passes for a commit with a green push-triggered run, refuses an unpushed commit).

## Deviations from Plan

- **Orchestrator ran the plan inline.** The executor spawn for this plan was declined by the permission
  classifier, so Tasks 1 and 2 were run by the orchestrator.
- **Shellcheck not available locally** (not on PATH, not in `.tools/`, not downloaded). The `run:` blocks
  were read by hand; the first runner run was the first shellcheck run and it was clean.
- **[Rule 3 - blocking] ESLint ignored-directory fix** (`5275262`): `.tools/` is gitignored and
  Prettier-ignored but was still linted, so `pnpm lint` failed on this machine. Added to the ESLint ignores.
- **Dependency audit missing from the pre-push list.** `pnpm audit:deps` was the one `verify` gate not
  run before the push, and it was the one that failed. Recorded as a rule in `tasks/lessons.md`.
- **Two `ci` runs instead of one** (D-17 planned one push): the second trigger was the PR #24 merge.

## Not verified

- The `ci-status` step inside `extension-release.yml` with the workflow's own token (`actions: read`)
  has not run: that needs a real `ext-v*` tag push, which is an owner action.
- A deliberately failing smoke blocking a deploy was proven by gate tests and mutants, not by a red
  smoke on the runner.
