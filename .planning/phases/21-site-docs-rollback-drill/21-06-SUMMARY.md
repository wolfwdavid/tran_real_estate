---
phase: 21-site-docs-rollback-drill
plan: 06
subsystem: site-docs-rollback-drill
tags: [runbook, rollback, push, ci, live-smoke]
requires: [21-05]
provides:
  - docs/RUNBOOK.md rollback section rewritten to the deploy-only re-run, with safety rules, pinned by scripts/runbook.test.ts
  - Deploy D2 on the live site at dfd7615 (ci 48192295287, deploy job 147935344885, live-smoke 48195914670)
affects: [21-07]
key-files:
  created: []
  modified:
    - docs/RUNBOOK.md
    - scripts/runbook.test.ts
key-decisions:
  - "Fast rollback is a re-run of only the deploy job of an earlier green ci run, possible for 7 days; Re-run all jobs and a ci dispatch are documented as not being rollbacks"
  - "D2 for the rollback drill is dfd7615; push 2 was docs-only, so D1 and D2 serve identical site content"
requirements-completed: []
completed: 2026-12-08
---

# Phase 21 Plan 06: RUNBOOK rollback rewrite and push 2 Summary

The RUNBOOK's rollback section now describes the procedure that works, and push 2 (`4ee9176..dfd7615`,
owner-approved, docs only) gave the drill its second consecutive deploy with a live artifact.

## Commits

- 31d198b docs(21-06): document the deploy-only rollback and pin it (docs/RUNBOOK.md, scripts/runbook.test.ts)
- dfd7615 docs(21-05): record push 1 and the live checks (planning records; rode along in push 2)

## What the section says now

- `git revert <bad-sha>` plus push stays first: it is the path when the fix must stay or the artifact has expired, and it deploys a new SHA.
- Fast rollback: `gh run rerun <run-id> --repo wolfwdavid/tran_real_estate --job <deploy-job-id>` republishes the tested
  artifact with no rebuild, possible for 7 days after the run (`retention-days: 7`). Two checks follow: live
  `_app/version.json` equals the rolled-back SHA, and the chained live-smoke is green and not superseded (a
  superseded result is not proof; run one manual dispatch with `base_url` and `expect_version`).
- Safety rules: no other `ci` run queued or running on `main`; never leave the old build live unintentionally; roll
  forward only after the rollback's smoke has concluded.
- Not a rollback: "Re-run all jobs" rebuilds and re-runs `pnpm audit:deps` against today's advisories; a
  `workflow_dispatch` of `ci` never deploys.

## Verification

- Pins written first and run red (3 failed), green after the rewrite; `scripts/runbook.test.ts` 34 tests
- Three mutation proofs, each restored from the scratchpad and `cmp`-identical. One mutant ("7 days" to "1 day")
  first survived because an existing pin matched other sentences; the pin was tightened to the exact sentence
- Docs-only proof at dfd7615: `pnpm audit:deps`, `check`, `lint`, `banned`, `guard`, `fixtures:check`,
  `hygiene:commits`, `secrets:scan`, `lint:workflows` exit 0; `pnpm test:unit` 381 files, 7645 tests passed
- `git diff --stat 4ee9176..dfd7615`: docs/RUNBOOK.md, scripts/runbook.test.ts and planning records only

## Delivery

| Item | Value |
|------|-------|
| Push | `4ee9176..dfd7615` |
| `ci` | 48192295287: success on `hygiene`, all three `quality` legs and `deploy` |
| Deploy job id | 147935344885 |
| Chained live-smoke | 48195914670: success, 84 passed |
| Live `_app/version.json` | `dfd76154c6802f1bcfb10c34deba4f87b16ef7c3` |
| Pages artifacts | D2 expires 2026-12-16T00:22:55Z; D1 unexpired, expires 2026-12-15T23:46:13Z |

## Deviations from Plan

- The executor did Tasks 1 and 2; the orchestrator ran the remaining gates, the push and the live checks.

## Not verified

- At this point the procedure was documented but not yet drilled; plan 21-07 records the drill.
