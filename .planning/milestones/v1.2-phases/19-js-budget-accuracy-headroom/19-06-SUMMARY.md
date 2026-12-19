---
phase: 19-js-budget-accuracy-headroom
plan: 06
subsystem: delivery
tags: [budget, dependabot, ci, runbook, owner-gated]
requires: [19-02, 19-05]
provides:
  - phase 19 pushed to main and deployed
  - Dependabot group PR #20 merged green on both JS budget steps
  - JS budget section in docs/RUNBOOK.md
  - 19-VERIFICATION.md delivery record
affects: [20]
key-files:
  created:
    - .planning/phases/19-js-budget-accuracy-headroom/19-VERIFICATION.md
  modified:
    - docs/RUNBOOK.md
    - apps/web/tests/e2e/helpers/js-transfer.ts
    - pnpm-workspace.yaml
    - pnpm-lock.yaml
requirements-completed: [BUDGET-03]
completed: 2026-12-02
---

# Phase 19 Plan 06: Owner-gated delivery Summary

Phase 19 is on main and deployed, and Dependabot group PR #20 is merged green on both JS budget steps. Every push and the merge were approved by the owner one at a time.

## What was done

- Pre-flight on a clean tree: green except full `pnpm lint`, which fails locally only on the untracked `.tools/p19/` scratch directory.
- Checkpoint 1: pushed 27 commits (341ceb3). ci run 46530349623 failed on the sub leg because `budget-transfer.spec.ts` read the root build at collection time and the sub leg only has build-sub. Fixed in acf4b31; ci run 46537036070 green on all legs, deploy and live-smoke 46541074178 green.
- Checkpoint 2: Dependabot closed PR #19 and opened PR #20 itself (27 updates, svelte capped at 5.58.0). Pushed a formatting-only commit (119 `.svelte` files) for the new Prettier. CI then failed at `pnpm audit:deps` on advisories published that day for cross-spawn and ws; at the owner's request, added pnpm overrides for both. ci run 46762497860 green on all legs with both JS budget steps passed under vite 8.4.0 and @sveltejs/kit 3.4.1.
- Checkpoint 3: PR #20 merged by rebase at 624f9e3. ci run 46789939373 and live-smoke 46793076034 green.
- Task 2: `### JS budget` added to docs/RUNBOOK.md under "Dependabot policy" (bad63cb); 19-VERIFICATION.md completed with evidence for the four ROADMAP criteria.

## Deviations

- The plan expected the group PR "recreated without Svelte". Dependabot kept svelte and capped it at 5.58.0, which is what the ignore (from 5.58.1) specifies.
- A second push to main was needed for the sub-leg spec bug (acf4b31), a defect in 19-05 that only a leg without the root build can show.
- The audit overrides are outside the plan; they were needed for any CI run to pass after the advisories appeared, on main as well as on the PR.
- The RUNBOOK section is a `###` under "Dependabot policy", not a new `##`: `scripts/runbook.test.ts` locks the twelve `##` headings.
- Task 1 added `pnpm build:sub`, which the plan's build list omitted although `csp:assert` and `seo:assert` read that build.

## Carried forward

- The `shell` chunk group relies on undocumented rolldown chunk-name ordering; the 404 page test on root and sub is the guard.
- Cross-check tolerance (1,024 B) is now wider than nodes 0 and 1 together (902 B).
- Tightest headroom under the 58 KB line: 0.7 KB (`tools/affordability/`, configured build, 2026-12-02).
- `.github/dependabot.yml` comment still says "about 4 KB"; the RUNBOOK says "about 3.9 KB".

## Self-Check: PASSED
