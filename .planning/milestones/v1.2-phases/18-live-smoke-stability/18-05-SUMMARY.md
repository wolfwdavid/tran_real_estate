---
phase: 18-live-smoke-stability
plan: 05
subsystem: testing
tags: [smoke, github-pages, rate-limit, proof-runs]

requires:
  - phase: 18-live-smoke-stability
    provides: The volume cut (18-02), 429 evidence and superseded handling (18-03), the RUNBOOK volume record and local gate (18-04)
provides:
  - Three consecutive green chained live-smoke runs, each on its own owner-approved push
  - RUNBOOK "Proof runs (SMOKE-07)" list with the three run ids
  - 18-VERIFICATION.md proof-run table
affects: [19, 20]

tech-stack:
  added: []
  patterns:
    - "A proof push carries the record of the previous proof run, so each push has real content"

key-files:
  created:
    - .planning/phases/18-live-smoke-stability/18-VERIFICATION.md
  modified:
    - docs/RUNBOOK.md

key-decisions:
  - "The run 3 record (823508f) stays local and goes up with the next phase's first push; no fourth push was made"

requirements-completed: [SMOKE-07, SMOKE-08] # SMOKE-08 added in Phase 27: closed by the superseded drill of 2026-11-28 (re-run of chained run 45464746530, attempt 2), recorded in 18-VERIFICATION.md

duration: 3 pushes over 2026-11-24 to 2026-11-25
completed: 2026-11-25
---

# Phase 18 Plan 05: Owner-gated proof pushes Summary

**Three consecutive pushes to `main` each produced a green chained live-smoke run: 84 passed, 0 failed, no 429, retries 0.**

## Proof runs

| Push | Pushed SHA | ci run | live-smoke run | Result |
| ---- | ---------- | ------ | -------------- | ------ |
| 1 | `e9fbb74` (19 commits: 5 planning, 14 Phase 18) | 45461083565 | 45464746530 | 84 passed in 22.9 s |
| 2 | `5a68c3f` (run 1 record) | 45471276622 | 45474914496 | 84 passed in 18.3 s |
| 3 | `dac9e51` (run 2 record) | 45538752507 | 45541492177 | 84 passed in 18.2 s |

Each run: event `workflow_run`, head SHA equal to the pushed SHA, attempt 1, conclusion success, no 429 line from the suite, no superseded notice. Each push was approved by the owner in its own dialog, after the previous chained run had finished and with no run queued.

## Commits

- `5a68c3f` docs(smoke): record proof run 1 (pushed)
- `dac9e51` docs(smoke): record proof run 2 (pushed)
- `823508f` docs(smoke): record proof run 3 (local, not pushed)

## What the live runs confirmed

- The nine-route live sample ran for the first time and listed 84 tests, as projected in 18-02.
- The live suite took 18 to 23 s (the pre-cut suite took about 37 s for 121 tests).
- The site already served the expected commit at the first version poll ("live at ... after 0 s") in all three runs.

## Not exercised

- The superseded lookup never ran on a runner: no run saw a served commit other than the expected one. The `GITHUB_TOKEN` compare call with the Actions token is therefore still covered by unit tests and source pins only (18-03).
- The live request count was not measured on the live origin; 1,535 remains a projection from the local emulator. The evidence for staying under the limit is three runs without a 429.

## Deviations

- Tasks were run by the orchestrator, not an executor, because every push needed the owner's approval.
- The background poll for run 3 was stopped by the host for low memory; the result was read once afterwards with read-only `gh` calls.
- The run bullets also carry the ci run id and the suite duration.
