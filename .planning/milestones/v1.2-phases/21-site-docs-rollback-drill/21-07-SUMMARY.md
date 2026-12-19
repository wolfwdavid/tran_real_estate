---
phase: 21-site-docs-rollback-drill
plan: 07
subsystem: site-docs-rollback-drill
tags: [rollback, drill, live, runbook]
requires: [21-06]
provides:
  - The rollback path drilled once on the live site and recorded in docs/RUNBOOK.md (### Rollback drill)
  - RUNBOOK rollback steps corrected to what the drill showed, pinned by scripts/runbook.test.ts
affects: []
key-files:
  created: []
  modified:
    - docs/RUNBOOK.md
    - scripts/runbook.test.ts
key-decisions:
  - "A re-run of only the deploy job chains live-smoke by itself with the old SHA as the expected version; no dispatch is needed"
  - "A 5xx from gh run rerun changes nothing: check the run's attempt number and retry once"
requirements-completed: [SMOKE-09, EXT-11, DOCS-01, DOCS-02, DOCS-03]
completed: 2026-12-08
---

# Phase 21 Plan 07: rollback drill Summary

The rollback was performed once on the live site, with the owner's approval for each live step, and the
site ended on the newest commit with a green live smoke. The old build was live for 5 minutes 46 seconds.

## The drill (times UTC, 2026-12-09; local day 2026-12-08)

| Step | Time | Result |
|------|------|--------|
| Pre-flight | 01:47 | No run queued or in progress on `main`; live version dfd7615 (D2) |
| Rollback, first try | 01:47:07 | `gh run rerun 48185498606 --job 147914490814` failed with HTTP 502 from the GitHub API; run stayed at attempt 1, live site unchanged |
| Rollback, retry | 01:48:17 | Same command succeeded; attempt 2, deploy job 147976335069, 01:48:24 to 01:48:33 (9 s); live `_app/version.json` reported 4ee9176 (D1) |
| Rollback smoke | 01:48:37 to about 01:50:21 | Chained live-smoke 48207933492: `SMOKE_EXPECT_VERSION` = D1, 84 passed, not superseded, no 429 |
| Roll forward | 01:53:55 | `gh run rerun 48192295287 --job 147935344885` succeeded; attempt 2, deploy job 147978925658, 01:54:02 to 01:54:19; live version D2 |
| Roll-forward smoke | 01:54:22 to about 01:55:49 | Chained live-smoke 48208706381: `SMOKE_EXPECT_VERSION` = D2, 84 passed |

D1 = `4ee9176a1538e7c52f72bc5b8b1bd5110bc71d3a`, D2 = `dfd76154c6802f1bcfb10c34deba4f87b16ef7c3`. Push 2 was
docs-only, so both builds serve identical site content.

## Commits

- cbeb723 docs(21-07): record the rollback drill and correct the rollback steps (docs/RUNBOOK.md, scripts/runbook.test.ts)

## What the drill changed in the RUNBOOK

1. A failed `gh run rerun` with a 5xx changes nothing: check the run's attempt number, retry once, stop on a second failure.
2. A re-run of `ci`'s deploy job does chain `live-smoke`, with the old SHA as `SMOKE_EXPECT_VERSION`; a dispatch is only the fallback.
3. `gh run list` shows the default-branch tip as that live-smoke run's head SHA; the expected version in the log proves which commit was tested.
4. Each re-run creates a new attempt with a new deploy job id; the original attempt's deploy job id keeps working for `--job`.

## Verification

- `scripts/runbook.test.ts`: 7 new tests written first and run red, 41 tests green after the record
- Ten mutants, each red and restored `cmp`-identical; the SHA and run-id pins were tightened to exact values
- `pnpm check`, `lint`, `banned`, `guard`, `fixtures:check`, `lint:workflows`, `audit:deps`, `secrets:scan`,
  `hygiene:commits` exit 0; `pnpm test:unit` 7652 tests passed

## Deviations from Plan

- The orchestrator performed the drill checkpoints (as planned) and the executor wrote the record from the
  orchestrator's observations; the executor did not query GitHub.
- One retry of the rollback re-run after the HTTP 502, under the same owner approval.

## Not verified

- A rollback between builds with different site content (D1 and D2 were identical in content, so a visible
  difference was not part of the proof; the version file and the smoke's version test were).
- A rollback of a run older than the drill's (artifact age was about 2 hours; the 7-day window is from the
  artifact expiry dates, not from a re-run at day 6).
